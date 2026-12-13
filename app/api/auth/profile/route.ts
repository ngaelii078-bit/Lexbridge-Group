import { HttpError, json, readJson, route } from "@/lib/http";
import { requireUser } from "@/lib/sessions";
import { renameUser } from "@/lib/users";
import { isObject, text } from "@/lib/validate";

/** Change your own display name: the name colleagues see on quotes and in the activity feed. */
export const POST = route(async (request) => {
  const user = await requireUser(request, { write: true });
  const body = await readJson(request, 10_000);
  if (!isObject(body)) throw new HttpError(400, "invalid");
  const name = text(body.name, 1, 120);
  if (name === null) throw new HttpError(422, "invalid", { name: "Enter your name (up to 120 characters)." });
  await renameUser(user.id, name);
  return json(200, { user: { ...user, name } });
});
