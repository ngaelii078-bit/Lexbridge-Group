import { query } from "./db";
import { HttpError } from "./http";
import { isObject } from "./validate";

/** The lists that make up the shared workspace. The browser may only write these. */
export const COLLECTIONS = [
  "deals", "customers", "jobs", "invoices", "events", "activity", "inbox", "prospects", "campaigns", "replies",
] as const;
export type CollectionName = (typeof COLLECTIONS)[number];
export type Workspace = { seedDay: string } & Record<CollectionName, Record<string, unknown>[]>;
export type WorkspacePatch = Partial<Workspace>;

const MAX_ITEMS = 20_000;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

type Row = { data: Record<string, unknown>; version: string };

const listOf = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? (value as Record<string, unknown>[]) : []);

function toWorkspace(data: Record<string, unknown>): Workspace {
  const out = { seedDay: typeof data.seedDay === "string" ? data.seedDay : "" } as Workspace;
  for (const name of COLLECTIONS) out[name] = listOf(data[name]);
  return out;
}

/**
 * Checks the shape of a save. Only the known lists are accepted, every entry has to be an
 * object with a short text id, and ids may not repeat inside a list.
 */
export function parsePatch(input: unknown): WorkspacePatch {
  if (!isObject(input)) throw new HttpError(400, "invalid");
  const patch: WorkspacePatch = {};
  for (const [key, value] of Object.entries(input)) {
    if (key === "seedDay") {
      if (typeof value !== "string" || (value !== "" && !ISO_DAY.test(value))) throw new HttpError(400, "invalid");
      patch.seedDay = value;
      continue;
    }
    const name = COLLECTIONS.find((collection) => collection === key);
    if (!name) throw new HttpError(400, "unknown-collection");
    if (!Array.isArray(value) || value.length > MAX_ITEMS) throw new HttpError(400, "invalid");
    const seen = new Set<string>();
    for (const item of value) {
      if (!isObject(item) || typeof item.id !== "string" || item.id.length < 1 || item.id.length > 128) throw new HttpError(400, "invalid");
      if (seen.has(item.id)) throw new HttpError(400, "duplicate-id");
      seen.add(item.id);
    }
    patch[name] = value as Record<string, unknown>[];
  }
  if (!Object.keys(patch).length) throw new HttpError(400, "invalid");
  return patch;
}

export async function readWorkspace(): Promise<{ version: number; data: Workspace }> {
  const { rows } = await query<Row>("select data, version from crm_workspace where id = 1");
  if (!rows[0]) throw new Error("workspace row is missing");
  return { version: Number(rows[0].version), data: toWorkspace(rows[0].data) };
}

export async function workspaceVersion(): Promise<number> {
  const { rows } = await query<{ version: string }>("select version from crm_workspace where id = 1");
  if (!rows[0]) throw new Error("workspace row is missing");
  return Number(rows[0].version);
}

/**
 * Replaces the lists named in the patch, but only if nobody else has saved since the caller
 * last read the workspace. Otherwise it is a 409 and the caller has to reload and try again.
 */
export async function saveWorkspace(patch: WorkspacePatch, expectedVersion: number, userId: string): Promise<number> {
  const { rows } = await query<{ version: string }>(
    `update crm_workspace
        set data = data || $1::jsonb, version = version + 1, updated_at = now(), updated_by = $2
      where id = 1 and version = $3
      returning version`,
    [JSON.stringify(patch), userId, expectedVersion],
  );
  if (!rows[0]) throw new HttpError(409, "conflict");
  return Number(rows[0].version);
}

/** Replaces the whole workspace. Used by administrators to load or clear the sample data. */
export async function replaceWorkspace(data: WorkspacePatch, expectedVersion: number, userId: string): Promise<number> {
  const { rows } = await query<{ version: string }>(
    `update crm_workspace
        set data = $1::jsonb, version = version + 1, updated_at = now(), updated_by = $2
      where id = 1 and version = $3
      returning version`,
    [JSON.stringify(toWorkspace(data as Record<string, unknown>)), userId, expectedVersion],
  );
  if (!rows[0]) throw new HttpError(409, "conflict");
  return Number(rows[0].version);
}
