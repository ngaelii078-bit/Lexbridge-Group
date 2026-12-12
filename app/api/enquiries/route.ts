import { listEnquiries, setHandled } from "@/lib/enquiries";
import { HttpError, json, readJson, route } from "@/lib/http";
import { requireUser } from "@/lib/sessions";
import { UUID, isObject } from "@/lib/validate";

/** The website inbox: enquiries posted by the public website, newest unhandled first. */
export const GET = route(async (request) => {
  await requireUser(request);
  return json(200, { enquiries: await listEnquiries() });
});

export const PATCH = route(async (request) => {
  await requireUser(request, { write: true });
  const body = await readJson(request, 10_000);
  if (!isObject(body) || typeof body.id !== "string" || !UUID.test(body.id) || typeof body.handled !== "boolean") {
    throw new HttpError(400, "invalid");
  }
  return json(200, { enquiry: await setHandled(body.id.toLowerCase(), body.handled) });
});
