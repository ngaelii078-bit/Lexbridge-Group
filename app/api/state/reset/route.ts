import { HttpError, json, readJson, route } from "@/lib/http";
import { requireUser } from "@/lib/sessions";
import { isObject, version } from "@/lib/validate";
import { parsePatch, replaceWorkspace } from "@/lib/workspace";

/**
 * Replaces the whole workspace: an administrator loading the sample data, or clearing
 * everything. An empty object clears the workspace.
 */
export const POST = route(async (request) => {
  const user = await requireUser(request, { write: true, admin: true });
  const body = await readJson(request, 4_000_000);
  if (!isObject(body) || !isObject(body.data)) throw new HttpError(400, "invalid");
  const expected = version(body.expectedVersion);
  if (expected === null) throw new HttpError(400, "invalid-version");
  const data = Object.keys(body.data).length ? parsePatch(body.data) : {};
  return json(200, { version: await replaceWorkspace(data, expected, user.id) });
});
