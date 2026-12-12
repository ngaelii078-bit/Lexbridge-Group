export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Trimmed string within the length bounds, or null. */
export function text(value: unknown, min: number, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length >= min && trimmed.length <= max ? trimmed : null;
}

/** Like text(), but a missing value is treated as an empty string. */
export function optionalText(value: unknown, max: number): string | null {
  return value === undefined || value === null ? "" : text(value, 0, max);
}

export function email(value: unknown, max = 254): string | null {
  const candidate = text(value, 3, max);
  return candidate && EMAIL.test(candidate) ? candidate.toLowerCase() : null;
}

export function version(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1 ? value : null;
}
