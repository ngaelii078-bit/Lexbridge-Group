import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { query } from "./db";
import { assertSameOrigin, HttpError } from "./http";
import type { Role, User } from "./shared";

const COOKIE = "crm_session";
const TTL_SECONDS = 7 * 24 * 60 * 60;
const cookieBase = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

/** Only a hash of the token is stored, so a database leak does not hand out live sessions. */
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

async function readToken(): Promise<string | null> {
  const value = (await cookies()).get(COOKIE)?.value;
  return value && value.length <= 128 ? value : null;
}

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  await query("insert into crm_sessions (token_hash, user_id, expires_at) values ($1, $2, now() + make_interval(secs => $3))", [
    hashToken(token),
    userId,
    TTL_SECONDS,
  ]);
  (await cookies()).set(COOKIE, token, { ...cookieBase, maxAge: TTL_SECONDS });
}

export async function destroySession(): Promise<void> {
  const token = await readToken();
  if (token) await query("delete from crm_sessions where token_hash = $1", [hashToken(token)]);
  (await cookies()).set(COOKIE, "", { ...cookieBase, maxAge: 0 });
}

/** Signs the user out everywhere except the browser making this request. */
export async function destroyOtherSessions(userId: string): Promise<void> {
  const token = await readToken();
  await query("delete from crm_sessions where user_id = $1 and token_hash <> $2", [userId, token ? hashToken(token) : ""]);
}

export async function currentUser(): Promise<User | null> {
  const token = await readToken();
  if (!token) return null;
  const { rows } = await query<{ id: string; email: string; name: string; role: Role; must_change_password: boolean }>(
    `select u.id, u.email, u.name, u.role, u.must_change_password
       from crm_sessions s join crm_users u on u.id = s.user_id
      where s.token_hash = $1 and s.expires_at > now() and u.active`,
    [hashToken(token)],
  );
  const row = rows[0];
  return row ? { id: row.id, email: row.email, name: row.name, role: row.role, mustChangePassword: row.must_change_password } : null;
}

type Requirement = {
  /** The request changes data: also reject calls made from another website. */
  write?: boolean;
  admin?: boolean;
  /** Allow accounts that still have to replace a temporary password. */
  allowPendingPassword?: boolean;
};

/** Every data route starts here. Throws the right HTTP error unless a valid session exists. */
export async function requireUser(request: Request, requirement: Requirement = {}): Promise<User> {
  if (requirement.write) assertSameOrigin(request);
  const user = await currentUser();
  if (!user) throw new HttpError(401, "unauthenticated");
  if (user.mustChangePassword && !requirement.allowPendingPassword) throw new HttpError(403, "password-change-required");
  if (requirement.admin && user.role !== "admin") throw new HttpError(403, "forbidden");
  return user;
}
