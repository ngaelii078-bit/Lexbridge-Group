import { HttpError, assertSameOrigin, clientIp, json, readJson, route } from "@/lib/http";
import { dummyHash, verifyPassword } from "@/lib/passwords";
import { clearFailures, isLimited, pruneExpired, recordFailure } from "@/lib/rate-limit";
import { createSession } from "@/lib/sessions";
import { PASSWORD_MAX } from "@/lib/shared";
import { findForLogin } from "@/lib/users";
import { isObject } from "@/lib/validate";

export const POST = route(async (request) => {
  assertSameOrigin(request);
  const body = await readJson(request, 10_000);
  if (!isObject(body) || typeof body.email !== "string" || typeof body.password !== "string") throw new HttpError(400, "invalid");
  const email = body.email.trim().toLowerCase();
  const password = body.password;
  if (!email || email.length > 254 || !password || password.length > PASSWORD_MAX) throw new HttpError(401, "invalid-credentials");

  const emailKey = `email:${email}`;
  const ipKey = `ip:${clientIp(request)}`;
  if (await isLimited([{ key: emailKey, max: 8 }, { key: ipKey, max: 40 }])) throw new HttpError(429, "too-many-attempts");

  const user = await findForLogin(email);
  // Always verify something, so an unknown email takes as long as a wrong password.
  const matches = await verifyPassword(password, user?.password_hash ?? (await dummyHash()));
  if (!user || !user.active || !matches) {
    await recordFailure([emailKey, ipKey]);
    throw new HttpError(401, "invalid-credentials");
  }

  await clearFailures(emailKey);
  await pruneExpired();
  await createSession(user.id);
  return json(200, {
    user: { id: user.id, email: user.email, name: user.name, role: user.role, mustChangePassword: user.must_change_password },
  });
});
