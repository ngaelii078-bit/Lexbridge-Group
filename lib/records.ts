import { query, transaction } from "./db";
import { HttpError } from "./http";
import { SERVICES, STATUSES, type Collection, type CrmRecord, type Customer, type Deal } from "./shared";
import { EMAIL, isObject, optionalText, text } from "./validate";

type Row = {
  collection: Collection;
  record_id: string;
  data: Record<string, unknown>;
  version: string;
  created_at: Date;
  updated_at: Date;
};

const toRecord = (row: Row): CrmRecord<Record<string, unknown>> => ({
  collection: row.collection,
  id: row.record_id,
  data: row.data,
  version: Number(row.version),
  createdAt: row.created_at.toISOString(),
  updatedAt: row.updated_at.toISOString(),
});

function parseCustomer(input: Record<string, unknown>): Customer {
  const fields: Record<string, string> = {};
  const company = text(input.company, 1, 200);
  const contact = text(input.contact, 1, 200);
  const phone = text(input.phone, 1, 50);
  const emailValue = optionalText(input.email, 254);
  const notes = optionalText(input.notes, 2000);
  if (company === null) fields.company = "Enter the company name (up to 200 characters).";
  if (contact === null) fields.contact = "Enter the contact's name (up to 200 characters).";
  if (phone === null) fields.phone = "Enter a telephone number (up to 50 characters).";
  if (emailValue === null || (emailValue !== "" && !EMAIL.test(emailValue))) fields.email = "Enter a valid email address or leave it empty.";
  if (notes === null) fields.notes = "Keep notes under 2000 characters.";
  if (Object.keys(fields).length) throw new HttpError(422, "invalid", fields);
  return { company: company!, contact: contact!, phone: phone!, email: emailValue!.toLowerCase(), notes: notes! };
}

function parseDeal(input: Record<string, unknown>): Deal {
  const fields: Record<string, string> = {};
  const title = text(input.title, 1, 200);
  const customerId = text(input.customerId, 1, 128);
  const notes = optionalText(input.notes, 2000);
  const service = SERVICES.find((option) => option.id === input.service)?.id;
  const status = STATUSES.find((option) => option.id === input.status)?.id;
  if (title === null) fields.title = "Describe the enquiry (up to 200 characters).";
  if (customerId === null) fields.customerId = "Choose a customer.";
  if (!service) fields.service = "Choose a service.";
  if (!status) fields.status = "Choose a status.";
  if (notes === null) fields.notes = "Keep notes under 2000 characters.";
  if (Object.keys(fields).length) throw new HttpError(422, "invalid", fields);
  return { title: title!, customerId: customerId!, service: service!, status: status!, notes: notes! };
}

/** Only known fields are kept, so a client cannot store arbitrary data in a record. */
export function parseRecordData(collection: Collection, input: unknown): Customer | Deal {
  if (!isObject(input)) throw new HttpError(422, "invalid", { form: "Missing record details." });
  return collection === "customers" ? parseCustomer(input) : parseDeal(input);
}

export async function listRecords(collection: Collection, offset: number, limit: number) {
  const { rows } = await query<Row>(
    "select * from crm_records where collection = $1 order by created_at desc, record_id asc offset $2 limit $3",
    [collection, offset, limit + 1],
  );
  return { records: rows.slice(0, limit).map(toRecord), hasMore: rows.length > limit };
}

/**
 * Creates (expectedVersion null) or updates a record. An update only succeeds when the caller
 * read the current version; otherwise it is a 409 and the caller must reload.
 */
export async function saveRecord(collection: Collection, id: string, data: Customer | Deal, expectedVersion: number | null, userId: string) {
  return transaction(async (client) => {
    if (collection === "deals") {
      // The shared lock stops the customer being deleted while this enquiry is linked to it.
      const customer = await client.query(
        "select 1 from crm_records where collection = 'customers' and record_id = $1 for share",
        [(data as Deal).customerId],
      );
      if (!customer.rowCount) throw new HttpError(422, "invalid", { customerId: "That customer no longer exists. Choose another." });
    }
    const payload = JSON.stringify(data);
    const saved =
      expectedVersion === null
        ? await client.query<Row>(
            `insert into crm_records (collection, record_id, data, updated_by) values ($1, $2, $3::jsonb, $4)
             on conflict (collection, record_id) do nothing returning *`,
            [collection, id, payload, userId],
          )
        : await client.query<Row>(
            `update crm_records set data = $3::jsonb, version = version + 1, updated_at = now(), updated_by = $4
              where collection = $1 and record_id = $2 and version = $5 returning *`,
            [collection, id, payload, userId, expectedVersion],
          );
    if (!saved.rows[0]) throw new HttpError(409, "conflict");
    return toRecord(saved.rows[0]);
  });
}

export async function deleteRecord(collection: Collection, id: string, expectedVersion: number): Promise<void> {
  await transaction(async (client) => {
    const locked = await client.query<{ version: string }>(
      "select version from crm_records where collection = $1 and record_id = $2 for update",
      [collection, id],
    );
    if (!locked.rows[0] || Number(locked.rows[0].version) !== expectedVersion) throw new HttpError(409, "conflict");
    if (collection === "customers") {
      const linked = await client.query("select 1 from crm_records where collection = 'deals' and data->>'customerId' = $1 limit 1", [id]);
      if (linked.rowCount) throw new HttpError(409, "in-use");
    }
    await client.query("delete from crm_records where collection = $1 and record_id = $2", [collection, id]);
  });
}
