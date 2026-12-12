import { query } from "@/lib/db";
import { json } from "@/lib/http";

/** Used by Render to decide whether a deploy is healthy: the app must reach its database. */
export async function GET() {
  try {
    await query("select 1");
    return json(200, { ok: true });
  } catch (error) {
    console.error("health check failed:", error instanceof Error ? error.message : error);
    return json(503, { ok: false });
  }
}
