import { enquirySchema } from "@/lib/enquiry";
import { services } from "@/lib/content";
import { saveCrmEnquiry } from "@/lib/crm-enquiry";
import { deliverEnquiry, enquiryDeliveryMode } from "@/lib/enquiry-delivery";
import { sendEnquiryEmail } from "@/lib/enquiry-email";
import { z } from "zod";

// Per-instance limiter. It slows abuse but is not shared across serverless instances,
// so add Turnstile or a shared store before launch.
const hits = new Map<string, { n: number; until: number }>();
const WINDOW = 10 * 60 * 1000;
const LIMIT = 5;

function limited(ip: string) {
  const now = Date.now();
  if (hits.size > 5000) for (const [k, v] of hits) if (v.until < now) hits.delete(k);
  const h = hits.get(ip);
  if (!h || h.until < now) {
    hits.set(ip, { n: 1, until: now + WINDOW });
    return false;
  }
  h.n += 1;
  return h.n > LIMIT;
}

const reply = (status: number, body: object) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (limited(ip)) return reply(429, { error: "limit" });

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return reply(400, { error: "invalid" });
  }
  const parsed = enquirySchema.safeParse(json);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[String(i.path[0] ?? "form")] ??= i.message;
    return reply(422, { error: "invalid", fields });
  }

  const suppliedKey = req.headers.get("Idempotency-Key");
  const requestId = suppliedKey ? z.uuid().safeParse(suppliedKey) : null;
  if (requestId && !requestId.success) return reply(400, { error: "invalid" });
  const id = requestId?.success ? requestId.data : crypto.randomUUID();

  const { RESEND_API_KEY, ENQUIRY_TO, ENQUIRY_FROM, CRM_SUPABASE_URL, CRM_SUPABASE_SERVICE_ROLE_KEY, CRM_ORGANIZATION_ID } = process.env;
  const mode = enquiryDeliveryMode(Boolean(RESEND_API_KEY && ENQUIRY_TO && ENQUIRY_FROM), [CRM_SUPABASE_URL, CRM_SUPABASE_SERVICE_ROLE_KEY, CRM_ORGANIZATION_ID], z.uuid().safeParse(CRM_ORGANIZATION_ID).success);
  if (mode === "unavailable") return reply(503, { error: "not-connected" });

  const d = parsed.data;
  const picked = services.filter((s) => d.services.includes(s.id)).map((s) => s.name);
  const text = [
    d.kind === "assessment" ? "Strategic Value Assessment request" : d.kind === "quote" ? "Quote request" : "15-minute strategy session request",
    "",
    `Name: ${d.name}`,
    `Company: ${d.company}`,
    `Email: ${d.email}`,
    `Phone: ${d.phone}`,
    `${d.kind === "quote" ? "Help needed" : "Managing today"}: ${picked.length ? picked.join(", ") : "not given"}`,
    "",
    d.message || "No message.",
  ].join("\n");

  const notify = () => sendEnquiryEmail({
    apiKey: RESEND_API_KEY!, from: ENQUIRY_FROM!, to: ENQUIRY_TO!, replyTo: d.email,
    subject: d.kind === "assessment" ? "New assessment request" : d.kind === "quote" ? "New quote request" : "New strategy session request",
    text, requestId: id,
  });

  if (mode === "email") {
    try { await notify(); return reply(200, { ok: true }); }
    catch { console.error("enquiry mail failed"); return reply(502, { error: "send-failed" }); }
  }
  const result = await deliverEnquiry(
    () => saveCrmEnquiry({ url: CRM_SUPABASE_URL!, serviceRoleKey: CRM_SUPABASE_SERVICE_ROLE_KEY!, organizationId: CRM_ORGANIZATION_ID! }, id, d),
    notify,
  );
  if (!result.saved) {
    console.error("enquiry CRM save failed");
    return reply(503, { error: "save-failed" });
  }
  if (!result.notified) console.error("enquiry saved but email notification failed");
  return reply(200, { ok: true });
}
