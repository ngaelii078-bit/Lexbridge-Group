import { query } from "./db";
import { HttpError } from "./http";
import type { EnquiryKind, WebsiteEnquiry } from "./shared";
import { EMAIL, UUID, isObject, text } from "./validate";

type Row = {
  id: string;
  kind: EnquiryKind;
  name: string;
  company: string;
  email: string;
  phone: string;
  services: string[];
  message: string;
  handled: boolean;
  created_at: Date;
};

type Submission = Omit<WebsiteEnquiry, "handled" | "createdAt">;

const toEnquiry = (row: Row): WebsiteEnquiry => ({
  id: row.id,
  kind: row.kind,
  name: row.name,
  company: row.company,
  email: row.email,
  phone: row.phone,
  services: row.services,
  message: row.message,
  handled: row.handled,
  createdAt: row.created_at.toISOString(),
});

const KINDS: EnquiryKind[] = ["session", "assessment", "quote"];
const PHONE = /^[+\d][\d\s()-]{8,18}$/;
const SERVICE_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

/** Same limits as the website's own enquiry form; the website stays the first line of validation. */
export function parseSubmission(input: unknown): Submission {
  if (!isObject(input)) throw new HttpError(422, "invalid", { form: "Missing enquiry." });
  const fields: Record<string, string> = {};
  const id = typeof input.id === "string" && UUID.test(input.id) ? input.id.toLowerCase() : null;
  const kind = KINDS.find((value) => value === input.kind);
  const name = text(input.name, 2, 80);
  const company = text(input.company, 2, 120);
  const emailValue = text(input.email, 3, 160);
  const phone = text(input.phone, 9, 19);
  const message = text(input.message ?? "", 0, 2000);
  const services =
    Array.isArray(input.services) && input.services.length <= 32 && input.services.every((value) => typeof value === "string" && SERVICE_ID.test(value))
      ? [...new Set(input.services as string[])]
      : null;
  if (!id) fields.id = "A UUID is required.";
  if (!kind) fields.kind = "Unknown enquiry type.";
  if (name === null) fields.name = "Name must be 2 to 80 characters.";
  if (company === null) fields.company = "Company must be 2 to 120 characters.";
  if (emailValue === null || !EMAIL.test(emailValue)) fields.email = "A valid email address is required.";
  if (phone === null || !PHONE.test(phone)) fields.phone = "A valid phone number is required.";
  if (message === null) fields.message = "Message must be under 2000 characters.";
  if (services === null) fields.services = "Services must be a list of service ids.";
  if (Object.keys(fields).length) throw new HttpError(422, "invalid", fields);
  return { id: id!, kind: kind!, name: name!, company: company!, email: emailValue!.toLowerCase(), phone: phone!, services: services!, message: message! };
}

/**
 * Safe to retry: sending the same id with the same content again succeeds without creating a
 * duplicate. Reusing an id for different content is refused instead of overwriting.
 */
export async function submitEnquiry(enquiry: Submission): Promise<string> {
  const inserted = await query(
    `insert into crm_website_enquiries (id, kind, name, company, email, phone, services, message)
     values ($1, $2, $3, $4, $5, $6, $7::text[], $8) on conflict (id) do nothing returning id`,
    [enquiry.id, enquiry.kind, enquiry.name, enquiry.company, enquiry.email, enquiry.phone, enquiry.services, enquiry.message],
  );
  if (inserted.rowCount) return enquiry.id;
  const { rows } = await query<Row>("select * from crm_website_enquiries where id = $1", [enquiry.id]);
  const saved = rows[0];
  const same =
    saved &&
    saved.kind === enquiry.kind &&
    saved.name === enquiry.name &&
    saved.company === enquiry.company &&
    saved.email === enquiry.email &&
    saved.phone === enquiry.phone &&
    saved.message === enquiry.message &&
    saved.services.length === enquiry.services.length &&
    saved.services.every((value, index) => value === enquiry.services[index]);
  if (!same) throw new HttpError(409, "id-reused");
  return enquiry.id;
}

export async function listEnquiries(limit = 200): Promise<WebsiteEnquiry[]> {
  const { rows } = await query<Row>("select * from crm_website_enquiries order by handled asc, created_at desc limit $1", [limit]);
  return rows.map(toEnquiry);
}

export async function setHandled(id: string, handled: boolean): Promise<WebsiteEnquiry> {
  const { rows } = await query<Row>("update crm_website_enquiries set handled = $2 where id = $1 returning *", [id, handled]);
  if (!rows[0]) throw new HttpError(404, "not-found");
  return toEnquiry(rows[0]);
}
