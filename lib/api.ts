/** Browser-side helper for the CRM's own API. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ApiResult = { status: number; data: any };

/**
 * Calls the API with the session cookie. A missing or expired session sends the browser to
 * the sign-in screen; an account that still has a temporary password goes to set a new one.
 */
export async function call(path: string, init: { method?: string; body?: unknown } = {}): Promise<ApiResult> {
  const response = await fetch(path, {
    method: init.method ?? "GET",
    headers: init.body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
    credentials: "same-origin",
  });
  let data = null;
  if (response.status !== 204) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }
  if (!path.startsWith("/api/auth/")) {
    if (response.status === 401) window.location.assign("/login");
    else if (response.status === 403 && data?.error === "password-change-required") window.location.assign("/welcome");
  }
  return { status: response.status, data };
}
