import { HttpError, json, readJson, route } from "@/lib/http";
import { verifyPassword } from "@/lib/passwords";
import { clearFailures, isLimited, recordFailure } from "@/lib/rate-limit";
import { destroyOtherSessions, requireUser } from "@/lib/sessions";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/shared";
import { passwordHashOf, setPassword } from "@/lib/users";
import { isObject } from "@/lib/validate";

/** Change your own password. Requires the current one, and signs out your other devices. */
export const POST = route(async (request) => {
  const user = await requireUser(request, { write: true, allowPendingPassword: true });
  const body = await readJson(request, 10_000);
  if (!isObject(body) || typeof body.current !== "string" || typeof body.next !== "string") throw new HttpError(400, "invalid");
  if (body.next.length < PASSWORD_MIN || body.next.length > PASSWORD_MAX) {
    throw new HttpError(422, "invalid", { next: `Use ${PASSWORD_MIN} to ${PASSWORD_MAX} characters.` });
  }

  const key = `password:${user.id}`;
  if (await isLimited([{ key, max: 8 }])) throw new HttpError(429, "too-many-attempts");
  const hash = await passwordHashOf(user.id);
  if (!hash || body.current.length > PASSWORD_MAX || !(await verifyPassword(body.current, hash))) {
    await recordFailure([key]);
    throw new HttpError(422, "invalid", { current: "That is not your current password." });
  }
  if (body.next === body.current) throw new HttpError(422, "invalid", { next: "Choose a different password from the current one." });

  await setPassword(user.id, body.next, false);
  await destroyOtherSessions(user.id);
  await clearFailures(key);
  return json(200, { user: { ...user, mustChangePassword: false } });
});
