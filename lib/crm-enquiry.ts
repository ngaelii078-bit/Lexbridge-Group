import type { Enquiry } from "./enquiry";

type Config = { url: string; serviceRoleKey: string; organizationId: string };

/** This function is used only by the server route; the service key is never sent to the browser. */
export async function saveCrmEnquiry(
  config: Config, requestId: string, enquiry: Enquiry, request: typeof fetch = fetch,
): Promise<void> {
  const url = new URL("/rest/v1/rpc/submit_website_enquiry", config.url);
  if (url.protocol !== "https:") throw new Error("CRM URL must use HTTPS");
  const response = await request(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: config.serviceRoleKey,
      Authorization: `Bearer ${config.serviceRoleKey}`,
    },
    body: JSON.stringify({
      target_org: config.organizationId, enquiry_id: requestId,
      submitted_kind: enquiry.kind, submitted_name: enquiry.name, submitted_company: enquiry.company,
      submitted_email: enquiry.email, submitted_phone: enquiry.phone,
      submitted_services: enquiry.services, submitted_message: enquiry.message,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok || await response.json() !== requestId) throw new Error("CRM save was not confirmed");
}
