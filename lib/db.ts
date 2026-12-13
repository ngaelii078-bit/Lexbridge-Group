import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg";
import { hashPassword } from "./passwords";
import { PASSWORD_MAX, PASSWORD_MIN } from "./shared";

declare global {
  var __crmPool: Pool | undefined;
  var __crmReady: Promise<void> | undefined;
}

/** Arbitrary constant: serializes schema setup when several instances start together. */
const SETUP_LOCK = 4821006;

/**
 * Schema changes are append-only: add a new entry, never edit an applied one.
 * Each entry runs once, inside its own transaction.
 */
const MIGRATIONS: { id: number; name: string; sql: string }[] = [
  {
    id: 1,
    name: "foundation",
    sql: `
      create table crm_users (
        id uuid primary key default gen_random_uuid(),
        email text not null check (length(email) between 3 and 254 and email = lower(email)),
        name text not null check (length(trim(name)) between 1 and 120),
        password_hash text not null,
        role text not null default 'member' check (role in ('admin', 'member')),
        active boolean not null default true,
        must_change_password boolean not null default false,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      create unique index crm_users_email_key on crm_users (email);

      create table crm_sessions (
        token_hash text primary key,
        user_id uuid not null references crm_users(id) on delete cascade,
        created_at timestamptz not null default now(),
        expires_at timestamptz not null
      );
      create index crm_sessions_user_idx on crm_sessions (user_id);
      create index crm_sessions_expires_idx on crm_sessions (expires_at);

      create table crm_login_attempts (
        id bigserial primary key,
        key text not null,
        attempted_at timestamptz not null default now()
      );
      create index crm_login_attempts_key_idx on crm_login_attempts (key, attempted_at desc);

      -- One row per customer or enquiry. "version" lets the server refuse a save
      -- made from a stale copy instead of silently overwriting a colleague's edit.
      create table crm_records (
        collection text not null check (collection in ('customers', 'deals')),
        record_id text not null check (length(record_id) between 1 and 128),
        data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 262144),
        version bigint not null default 1 check (version > 0),
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        updated_by uuid not null references crm_users(id),
        primary key (collection, record_id)
      );
      create index crm_records_deal_customer_idx on crm_records ((data->>'customerId')) where collection = 'deals';

      create table crm_website_enquiries (
        id uuid primary key,
        kind text not null check (kind in ('session', 'assessment', 'quote')),
        name text not null check (length(trim(name)) between 2 and 80),
        company text not null check (length(trim(company)) between 2 and 120),
        email text not null check (length(email) between 3 and 160),
        phone text not null check (length(phone) between 9 and 19),
        services text[] not null check (cardinality(services) <= 32),
        message text not null check (length(message) <= 2000),
        handled boolean not null default false,
        created_at timestamptz not null default now()
      );
      create index crm_website_enquiries_created_idx on crm_website_enquiries (created_at desc);
    `,
  },
  {
    id: 2,
    name: "workspace",
    sql: `
      -- The CRM screens work on one shared workspace: pipeline, customers, jobs, invoices,
      -- schedule, outreach and the activity feed. "version" goes up by one on every save, so
      -- a save made from a stale copy is refused instead of overwriting a colleague's change.
      create table crm_workspace (
        id smallint primary key check (id = 1),
        data jsonb not null check (jsonb_typeof(data) = 'object'),
        version bigint not null default 1 check (version > 0),
        updated_at timestamptz not null default now(),
        updated_by uuid references crm_users(id)
      );
      insert into crm_workspace (id, data) values (1, '{}'::jsonb);
    `,
  },
];

function sslOption(url: string) {
  const mode = (process.env.DATABASE_SSL ?? "").toLowerCase();
  if (mode === "verify") return { rejectUnauthorized: true };
  if (mode === "require") return { rejectUnauthorized: false };
  if (mode === "off" || mode === "disable") return undefined;
  // Render's public database hostnames need TLS; its private hostnames do not.
  try {
    return new URL(url).hostname.endsWith(".render.com") ? { rejectUnauthorized: false } : undefined;
  } catch {
    return undefined;
  }
}

function createPool(): Pool {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const pool = new Pool({
    connectionString: url,
    ssl: sslOption(url),
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });
  pool.on("error", (error) => console.error("database pool error:", error.message));
  return pool;
}

async function bootstrapAdmin(client: PoolClient) {
  const existing = await client.query<{ n: string }>("select count(*) as n from crm_users");
  if (Number(existing.rows[0].n) > 0) return;
  const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!email || !password) {
    console.warn("No users exist. Set ADMIN_EMAIL and ADMIN_PASSWORD, then restart, to create the first administrator.");
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    console.error("ADMIN_EMAIL is not a valid email address; no administrator was created.");
    return;
  }
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    console.error(`ADMIN_PASSWORD must be ${PASSWORD_MIN} to ${PASSWORD_MAX} characters; no administrator was created.`);
    return;
  }
  await client.query(
    "insert into crm_users (email, name, password_hash, role, must_change_password) values ($1, $2, $3, 'admin', true) on conflict do nothing",
    [email, "Administrator", await hashPassword(password)],
  );
  console.log("Created the first administrator account from ADMIN_EMAIL.");
}

async function setUp(pool: Pool) {
  const client = await pool.connect();
  try {
    await client.query("select pg_advisory_lock($1)", [SETUP_LOCK]);
    try {
      await client.query(
        "create table if not exists crm_migrations (id integer primary key, name text not null, applied_at timestamptz not null default now())",
      );
      const applied = await client.query<{ id: number }>("select id from crm_migrations");
      const done = new Set(applied.rows.map((row) => row.id));
      for (const migration of MIGRATIONS) {
        if (done.has(migration.id)) continue;
        await client.query("begin");
        try {
          await client.query(migration.sql);
          await client.query("insert into crm_migrations (id, name) values ($1, $2)", [migration.id, migration.name]);
          await client.query("commit");
        } catch (error) {
          await client.query("rollback");
          throw error;
        }
      }
      await bootstrapAdmin(client);
    } finally {
      await client.query("select pg_advisory_unlock($1)", [SETUP_LOCK]);
    }
  } finally {
    client.release();
  }
}

/** Resolves once the schema exists. A failed attempt is retried on the next call. */
export async function ready(): Promise<Pool> {
  const pool = (globalThis.__crmPool ??= createPool());
  globalThis.__crmReady ??= setUp(pool).catch((error) => {
    globalThis.__crmReady = undefined;
    throw error;
  });
  await globalThis.__crmReady;
  return pool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []): Promise<QueryResult<T>> {
  const pool = await ready();
  return pool.query<T>(text, params);
}

/** Runs the callback in one transaction; rolls back if it throws. */
export async function transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const pool = await ready();
  const client = await pool.connect();
  try {
    await client.query("begin");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
