import { HttpError, json, readJson, route } from "@/lib/http";
import { requireUser } from "@/lib/sessions";
import { PASSWORD_MAX, PASSWORD_MIN, type Role } from "@/lib/shared";
import { createUser, listUsers, setPassword, updateUser } from "@/lib/users";
import { UUID, email as parseEmail, isObject, text } from "@/lib/validate";

const roleOf = (value: unknown): Role | null => (value === "admin" || value === "member" ? value : null);

function temporaryPassword(value: unknown): string {
  if (typeof value !== "string" || value.length < PASSWORD_MIN || value.length > PASSWORD_MAX) {
    throw new HttpError(422, "invalid", { password: `Use ${PASSWORD_MIN} to ${PASSWORD_MAX} characters.` });
  }
  return value;
}

/** Team management is for administrators only. There is no public sign-up. */
export const GET = route(async (request) => {
  await requireUser(request, { admin: true });
  return json(200, { users: await listUsers() });
});

export const POST = route(async (request) => {
  await requireUser(request, { write: true, admin: true });
  const body = await readJson(request, 10_000);
  if (!isObject(body)) throw new HttpError(400, "invalid");
  const fields: Record<string, string> = {};
  const name = text(body.name, 1, 120);
  const address = parseEmail(body.email);
  const role = roleOf(body.role);
  if (name === null) fields.name = "Enter the person's name.";
  if (address === null) fields.email = "Enter a valid email address.";
  if (role === null) fields.role = "Choose a role.";
  if (Object.keys(fields).length) throw new HttpError(422, "invalid", fields);
  const password = temporaryPassword(body.password);
  return json(200, { user: await createUser({ name: name!, email: address!, role: role!, password }) });
});

export const PATCH = route(async (request) => {
  const admin = await requireUser(request, { write: true, admin: true });
  const body = await readJson(request, 10_000);
  if (!isObject(body) || typeof body.id !== "string" || !UUID.test(body.id)) throw new HttpError(400, "invalid");
  const id = body.id.toLowerCase();
  // Administrators change their own password under "My account", and cannot lock themselves out.
  if (id === admin.id) throw new HttpError(409, "self");

  if (body.action === "reset-password") {
    await setPassword(id, temporaryPassword(body.password), true);
    return json(200, { ok: true });
  }
  if (body.action === "set-active" && typeof body.active === "boolean") {
    return json(200, { user: await updateUser(id, { active: body.active }) });
  }
  if (body.action === "set-role" && roleOf(body.role)) {
    return json(200, { user: await updateUser(id, { role: roleOf(body.role)! }) });
  }
  throw new HttpError(400, "invalid");
});
