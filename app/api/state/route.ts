import { HttpError, json, noContent, readJson, route } from "@/lib/http";
import { requireUser } from "@/lib/sessions";
import { isObject, version } from "@/lib/validate";
import { parsePatch, readWorkspace, saveWorkspace, workspaceVersion } from "@/lib/workspace";

/** One save may carry every list at once, so the cap is well above the other routes. */
const MAX_BODY = 4_000_000;

/** The shared workspace. With ?v=<version> it answers 204 when nothing has changed since. */
export const GET = route(async (request) => {
  await requireUser(request);
  const known = new URL(request.url).searchParams.get("v");
  if (known !== null && Number(known) === (await workspaceVersion())) return noContent();
  return json(200, await readWorkspace());
});

/** Saves the lists that changed. Send the version that was last read as expectedVersion. */
export const PUT = route(async (request) => {
  const user = await requireUser(request, { write: true });
  const body = await readJson(request, MAX_BODY);
  if (!isObject(body)) throw new HttpError(400, "invalid");
  const expected = version(body.expectedVersion);
  if (expected === null) throw new HttpError(400, "invalid-version");
  const patch = parsePatch(body.patch);
  // Only an administrator may switch the sample-data marker, through /api/state/reset.
  if ("seedDay" in patch) throw new HttpError(400, "invalid");
  return json(200, { version: await saveWorkspace(patch, expected, user.id) });
});
