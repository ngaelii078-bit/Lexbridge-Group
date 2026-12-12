import { createHash, timingSafeEqual } from "node:crypto";
import { parseSubmission, submitEnquiry } from "@/lib/enquiries";
import { HttpError, json, readJson, route } from "@/lib/http";

const digest = (value: string) => createHash("sha256").update(value).digest();

/**
 * Server-to-server endpoint for the public website. It is authenticated with the shared
 * INTAKE_TOKEN, never with a staff session, and must only be called from the website's server.
 */
export const POST = route(async (request) => {
  const expected = process.env.INTAKE_TOKEN ?? "";
  if (expected.length < 24) throw new HttpError(503, "intake-disabled");
  const header = request.headers.get("authorization") ?? "";
  const supplied = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!timingSafeEqual(digest(supplied), digest(expected))) throw new HttpError(401, "unauthenticated");
  const submission = parseSubmission(await readJson(request, 20_000));
  return json(200, { id: await submitEnquiry(submission) });
});
