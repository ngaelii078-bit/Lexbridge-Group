import { query, transaction } from "./db";
import { HttpError } from "./http";
import { hashPassword } from "./passwords";
import type { Role, TeamMember } from "./shared";

type Row = {
  id: string;
  email: string;
  name: string;
  role: Role;
  active: boolean;
  must_change_password: boolean;
  password_hash: string;
  created_at: Date;
};

const toMember = (row: Row): TeamMember => ({
  id: row.id,
  email: row.email,
  name: row.name,
  role: row.role,
  active: row.active,
  mustChangePassword: row.must_change_password,
  createdAt: row.created_at.toISOString(),
});

export async function findForLogin(email: string): Promise<Row | null> {
  const { rows } = await query<Row>("select * from crm_users where email = $1", [email]);
  return rows[0] ?? null;
}

export async function passwordHashOf(userId: string): Promise<string | null> {
  const { rows } = await query<{ password_hash: string }>("select password_hash from crm_users where id = $1", [userId]);
  return rows[0]?.password_hash ?? null;
}

export async function userCount(): Promise<number> {
  const { rows } = await query<{ n: string }>("select count(*) as n from crm_users");
  return Number(rows[0].n);
}

export async function listUsers(): Promise<TeamMember[]> {
  const { rows } = await query<Row>("select * from crm_users order by active desc, lower(name), email");
  return rows.map(toMember);
}

/** New accounts get a temporary password that must be replaced at first sign-in. */
export async function createUser(input: { email: string; name: string; role: Role; password: string }): Promise<TeamMember> {
  const hash = await hashPassword(input.password);
  const { rows } = await query<Row>(
    `insert into crm_users (email, name, role, password_hash, must_change_password)
     values ($1, $2, $3, $4, true) on conflict (email) do nothing returning *`,
    [input.email, input.name, input.role, hash],
  );
  if (!rows[0]) throw new HttpError(409, "email-taken");
  return toMember(rows[0]);
}

/** Stores a new password. `temporary` forces a change at next sign-in and ends every session. */
export async function setPassword(userId: string, password: string, temporary: boolean): Promise<void> {
  const hash = await hashPassword(password);
  await transaction(async (client) => {
    const updated = await client.query(
      "update crm_users set password_hash = $2, must_change_password = $3, updated_at = now() where id = $1",
      [userId, hash, temporary],
    );
    if (!updated.rowCount) throw new HttpError(404, "not-found");
    if (temporary) await client.query("delete from crm_sessions where user_id = $1", [userId]);
  });
}

/** Changes access. Refuses any change that would leave the CRM without an active administrator. */
export async function updateUser(userId: string, changes: { active?: boolean; role?: Role }): Promise<TeamMember> {
  return transaction(async (client) => {
    await client.query("select id from crm_users where role = 'admin' for update");
    const current = await client.query<Row>("select * from crm_users where id = $1 for update", [userId]);
    if (!current.rows[0]) throw new HttpError(404, "not-found");
    const active = changes.active ?? current.rows[0].active;
    const role = changes.role ?? current.rows[0].role;
    const updated = await client.query<Row>(
      "update crm_users set active = $2, role = $3, updated_at = now() where id = $1 returning *",
      [userId, active, role],
    );
    const admins = await client.query<{ n: string }>("select count(*) as n from crm_users where role = 'admin' and active");
    if (Number(admins.rows[0].n) === 0) throw new HttpError(409, "last-admin");
    if (!active) await client.query("delete from crm_sessions where user_id = $1", [userId]);
    return toMember(updated.rows[0]);
  });
}

export async function renameUser(userId: string, name: string): Promise<void> {
  const updated = await query("update crm_users set name = $2, updated_at = now() where id = $1", [userId, name]);
  if (!updated.rowCount) throw new HttpError(404, "not-found");
}
