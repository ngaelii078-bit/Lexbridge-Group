import { query } from "./db";

const WINDOW_MINUTES = 15;

/** Failed sign-ins are counted in the database so the limit holds across restarts and instances. */
export async function isLimited(limits: { key: string; max: number }[]): Promise<boolean> {
  for (const { key, max } of limits) {
    const { rows } = await query<{ n: string }>(
      "select count(*) as n from crm_login_attempts where key = $1 and attempted_at > now() - make_interval(mins => $2)",
      [key, WINDOW_MINUTES],
    );
    if (Number(rows[0].n) >= max) return true;
  }
  return false;
}

export async function recordFailure(keys: string[]): Promise<void> {
  await query("insert into crm_login_attempts (key) select unnest($1::text[])", [keys]);
}

export async function clearFailures(key: string): Promise<void> {
  await query("delete from crm_login_attempts where key = $1", [key]);
}

/** Housekeeping run on successful sign-in: drops expired sessions and old attempt rows. */
export async function pruneExpired(): Promise<void> {
  await query("delete from crm_sessions where expires_at < now()");
  await query("delete from crm_login_attempts where attempted_at < now() - interval '1 day'");
}
