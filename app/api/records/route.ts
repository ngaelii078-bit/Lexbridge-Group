import { HttpError, json, noContent, readJson, route } from "@/lib/http";
import { deleteRecord, listRecords, parseRecordData, saveRecord } from "@/lib/records";
import { requireUser } from "@/lib/sessions";
import { COLLECTIONS, type Collection } from "@/lib/shared";
import { UUID, isObject, version } from "@/lib/validate";

function collectionOf(value: unknown): Collection {
  const collection = COLLECTIONS.find((name) => name === value);
  if (!collection) throw new HttpError(400, "unknown-collection");
  return collection;
}

function recordIdOf(value: unknown): string {
  if (typeof value !== "string" || !UUID.test(value)) throw new HttpError(400, "invalid-id");
  return value.toLowerCase();
}

export const GET = route(async (request) => {
  await requireUser(request);
  const params = new URL(request.url).searchParams;
  const collection = collectionOf(params.get("collection"));
  const offset = Number(params.get("offset") ?? "0");
  const limit = Number(params.get("limit") ?? "100");
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 1_000_000 || !Number.isSafeInteger(limit) || limit < 1 || limit > 200) {
    throw new HttpError(400, "invalid-page");
  }
  return json(200, await listRecords(collection, offset, limit));
});

/** Create with expectedVersion null; update by sending the version that was last read. */
export const POST = route(async (request) => {
  const user = await requireUser(request, { write: true });
  const body = await readJson(request);
  if (!isObject(body)) throw new HttpError(400, "invalid");
  const collection = collectionOf(body.collection);
  const id = recordIdOf(body.id);
  const expected = body.expectedVersion === null || body.expectedVersion === undefined ? null : version(body.expectedVersion);
  if (body.expectedVersion !== null && body.expectedVersion !== undefined && expected === null) throw new HttpError(400, "invalid-version");
  const data = parseRecordData(collection, body.data);
  return json(200, { record: await saveRecord(collection, id, data, expected, user.id) });
});

export const DELETE = route(async (request) => {
  await requireUser(request, { write: true });
  const body = await readJson(request, 10_000);
  if (!isObject(body)) throw new HttpError(400, "invalid");
  const expected = version(body.expectedVersion);
  if (expected === null) throw new HttpError(400, "invalid-version");
  await deleteRecord(collectionOf(body.collection), recordIdOf(body.id), expected);
  return noContent();
});
