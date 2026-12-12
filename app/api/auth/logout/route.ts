import { assertSameOrigin, json, route } from "@/lib/http";
import { destroySession } from "@/lib/sessions";

export const POST = route(async (request) => {
  assertSameOrigin(request);
  await destroySession();
  return json(200, { ok: true });
});
