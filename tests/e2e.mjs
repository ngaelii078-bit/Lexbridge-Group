// End-to-end check against a running CRM with an EMPTY database.
// Usage: BASE_URL=http://127.0.0.1:4311 ADMIN_EMAIL=... ADMIN_PASSWORD=... INTAKE_TOKEN=... node tests/e2e.mjs
import { randomUUID } from "node:crypto";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const { ADMIN_EMAIL, ADMIN_PASSWORD, INTAKE_TOKEN } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !INTAKE_TOKEN) {
  console.error("Set ADMIN_EMAIL, ADMIN_PASSWORD and INTAKE_TOKEN to the values the server was started with.");
  process.exit(2);
}

let passed = 0;
const failures = [];
function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
  } else {
    failures.push(name);
    console.log(`FAIL  ${name}${detail ? `  -> ${detail}` : ""}`);
  }
}
const show = (result) => `${result.status} ${JSON.stringify(result.data)}`;

class Client {
  cookie = "";
  lastSetCookie = "";
  async call(path, { method = "GET", body, headers = {}, raw } = {}) {
    const response = await fetch(BASE + path, {
      method,
      redirect: "manual",
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(this.cookie ? { Cookie: this.cookie } : {}),
        ...headers,
      },
      body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined),
    });
    for (const line of response.headers.getSetCookie()) {
      const pair = line.split(";")[0];
      if (pair.startsWith("crm_session=")) {
        this.cookie = pair.length > "crm_session=".length ? pair : "";
        this.lastSetCookie = line;
      }
    }
    const textBody = await response.text();
    let data = null;
    try {
      data = textBody ? JSON.parse(textBody) : null;
    } catch {
      data = textBody;
    }
    return { status: response.status, data, headers: response.headers };
  }
  post(path, body, headers) {
    return this.call(path, { method: "POST", body, headers });
  }
}

const NEW_ADMIN_PASSWORD = `e2e-admin-${randomUUID()}`;
const anonymous = new Client();
const admin = new Client();
let result;

// --- availability and anonymous access
result = await anonymous.call("/api/health");
check("health is ok", result.status === 200 && result.data?.ok === true, show(result));

result = await anonymous.call("/");
check("the CRM sends a signed-out visitor to sign in", result.status === 307 && (result.headers.get("location") ?? "").endsWith("/login"), `${result.status} ${result.headers.get("location")}`);
for (const path of ["/pipeline", "/customers", "/finance", "/team", "/account"]) {
  const page = await anonymous.call(path);
  check(`signed-out ${path} goes to sign in`, page.status === 307 && (page.headers.get("location") ?? "").endsWith("/login"), String(page.status));
}
result = await anonymous.call("/login");
check("sign-in page loads", result.status === 200 && String(result.data).includes("Welcome back"), String(result.status));
check("sign-in page holds no customer data", !String(result.data).includes("Ironwood Retail"));
check("page sends a CSP", (result.headers.get("content-security-policy") ?? "").includes("frame-ancestors 'none'"));
check("page forbids framing", result.headers.get("x-frame-options") === "DENY");
check("page is not indexable", (result.headers.get("x-robots-tag") ?? "").includes("noindex"));

result = await anonymous.call("/api/auth/me");
check("anonymous me has no user and setup is complete", result.status === 200 && result.data?.user === null && result.data?.needsSetup === false, show(result));

for (const [method, path] of [["GET", "/api/state"], ["GET", "/api/team"], ["GET", "/api/enquiries"], ["GET", "/api/users"]]) {
  result = await anonymous.call(path, { method });
  check(`anonymous ${method} ${path} is refused`, result.status === 401, show(result));
}
result = await anonymous.call("/api/state", { method: "PUT", body: { expectedVersion: 1, patch: { customers: [] } } });
check("anonymous write is refused", result.status === 401, show(result));
result = await anonymous.post("/api/state/reset", { expectedVersion: 1, data: {} });
check("anonymous reset is refused", result.status === 401, show(result));

// --- sign-in
result = await admin.post("/api/auth/login", { email: ADMIN_EMAIL, password: "definitely-the-wrong-password" });
check("wrong password is refused", result.status === 401 && result.data?.error === "invalid-credentials", show(result));

result = await admin.post("/api/auth/login", { email: ADMIN_EMAIL, password: ADMIN_PASSWORD }, { Origin: "https://evil.example" });
check("cross-site sign-in is refused", result.status === 403, show(result));

result = await admin.call("/api/auth/login", { method: "POST", raw: "email=a&password=b", headers: { "Content-Type": "application/x-www-form-urlencoded" } });
check("form-encoded sign-in is refused", result.status === 415, show(result));

result = await admin.post("/api/auth/login", { email: ` ${ADMIN_EMAIL.toUpperCase()} `, password: ADMIN_PASSWORD });
check("admin signs in (email is case-insensitive)", result.status === 200 && result.data?.user?.role === "admin", show(result));
check("bootstrap admin must change password", result.data?.user?.mustChangePassword === true);
const cookieLine = admin.lastSetCookie.toLowerCase();
check("session cookie is HttpOnly", cookieLine.includes("httponly"), admin.lastSetCookie);
check("session cookie is SameSite=Lax", cookieLine.includes("samesite=lax"), admin.lastSetCookie);
check("session cookie is Secure", cookieLine.includes("secure"), admin.lastSetCookie);
check("response never contains the password hash", !JSON.stringify(result.data).includes("scrypt"));

result = await admin.call("/api/state");
check("data is locked until the temporary password is changed", result.status === 403 && result.data?.error === "password-change-required", show(result));

result = await admin.post("/api/auth/password", { current: ADMIN_PASSWORD, next: "short" });
check("short new password is refused", result.status === 422, show(result));
result = await admin.post("/api/auth/password", { current: "not-the-current-password", next: NEW_ADMIN_PASSWORD });
check("wrong current password is refused", result.status === 422 && Boolean(result.data?.fields?.current), show(result));
result = await admin.post("/api/auth/password", { current: ADMIN_PASSWORD, next: NEW_ADMIN_PASSWORD });
check("password change succeeds", result.status === 200 && result.data?.user?.mustChangePassword === false, show(result));

// --- the shared workspace
const put = (client, body, headers) => client.call("/api/state", { method: "PUT", body, headers });
const customerA = { id: "c-a", company: "Acme Freight", contact: "Thandi Nkosi", phone: "011 555 0100", email: "thandi@example.com" };
const dealA = { id: "LQ-1001", title: "Weekly pallets to Durban", customerId: "c-a", value: 85000, status: "enquiry" };

result = await admin.call("/api/state");
const LISTS = ["deals", "customers", "jobs", "invoices", "events", "activity", "inbox", "prospects", "campaigns", "replies"];
check("workspace starts empty at version 1", result.status === 200 && result.data?.version === 1 && result.data?.data?.seedDay === "" && LISTS.every((k) => Array.isArray(result.data.data[k]) && result.data.data[k].length === 0), show(result));

result = await put(admin, { expectedVersion: 1, patch: { customers: [customerA] } });
check("first save moves the workspace to version 2", result.status === 200 && result.data?.version === 2, show(result));
result = await admin.call("/api/state?v=2");
check("nothing new is a 204", result.status === 204, String(result.status));
result = await admin.call("/api/state?v=1");
check("an older copy gets the saved customer", result.status === 200 && result.data?.version === 2 && result.data?.data?.customers?.[0]?.company === "Acme Freight", show(result));

result = await put(admin, { expectedVersion: 1, patch: { customers: [] } });
check("a save from a stale copy is a conflict", result.status === 409 && result.data?.error === "conflict", show(result));
result = await admin.call("/api/state");
check("the stale save changed nothing", result.data?.version === 2 && result.data?.data?.customers?.length === 1, show(result));

const racers = await Promise.all(["A", "B"].map((tag) => put(admin, { expectedVersion: 2, patch: { customers: [{ ...customerA, contact: `Racer ${tag}` }] } })));
check("two simultaneous saves: exactly one wins", racers.map((r) => r.status).sort().join(",") === "200,409", racers.map((r) => r.status).join(","));

result = await put(admin, { expectedVersion: 3, patch: { deals: [dealA] } });
check("saving one list succeeds", result.status === 200 && result.data?.version === 4, show(result));
result = await admin.call("/api/state");
check("saving one list leaves the others alone", result.data?.data?.deals?.length === 1 && result.data?.data?.customers?.length === 1, show(result));

result = await put(admin, { expectedVersion: 4, patch: { users: [] } });
check("an unknown list is refused", result.status === 400 && result.data?.error === "unknown-collection", show(result));
result = await put(admin, { expectedVersion: 4, patch: { customers: [{ company: "No id" }] } });
check("an entry without an id is refused", result.status === 400, show(result));
result = await put(admin, { expectedVersion: 4, patch: { customers: [customerA, customerA] } });
check("a repeated id is refused", result.status === 400 && result.data?.error === "duplicate-id", show(result));
result = await put(admin, { expectedVersion: 4, patch: { customers: "everything" } });
check("a list that is not a list is refused", result.status === 400, show(result));
result = await put(admin, { expectedVersion: 4, patch: {} });
check("an empty save is refused", result.status === 400, show(result));
result = await put(admin, { expectedVersion: 4, patch: { seedDay: "2026-01-01" } });
check("the sample-data marker cannot be set by a normal save", result.status === 400, show(result));
result = await put(admin, { patch: { customers: [] } });
check("a save without a version is refused", result.status === 400 && result.data?.error === "invalid-version", show(result));
result = await put(admin, { expectedVersion: 4, patch: { customers: [{ id: "big", notes: "x".repeat(4_100_000) }] } });
check("an oversized save is refused", result.status === 413, String(result.status));
result = await put(admin, { expectedVersion: 4, patch: { customers: [] } }, { Origin: "https://evil.example" });
check("cross-site write is refused even with a valid session", result.status === 403 && result.data?.error === "forbidden-origin", show(result));
result = await put(admin, { expectedVersion: 4, patch: { activity: [{ id: "a1", text: "same origin" }] } }, { Origin: new URL(BASE).origin });
check("same-origin write is accepted", result.status === 200 && result.data?.version === 5, show(result));
result = await admin.call("/api/state");
check("refused saves changed nothing", result.data?.version === 5 && result.data?.data?.customers?.length === 1 && result.data?.data?.deals?.length === 1, show(result));

// --- website intake
const enquiryId = randomUUID();
const enquiry = { id: enquiryId, kind: "quote", name: "Sipho Dlamini", company: "Dlamini Retail", email: "sipho@example.com", phone: "+27 82 555 0101", services: ["nationwide-courier", "mailroom"], message: "Need a quote for daily collections." };
const intake = (body, token) => anonymous.call("/api/intake/enquiry", { method: "POST", body, headers: token ? { Authorization: `Bearer ${token}` } : {} });

result = await intake(enquiry, null);
check("intake without a token is refused", result.status === 401, show(result));
result = await intake(enquiry, "wrong-token-wrong-token-wrong-token");
check("intake with a wrong token is refused", result.status === 401, show(result));
result = await intake({ ...enquiry, phone: "12" }, INTAKE_TOKEN);
check("invalid intake is refused with field errors", result.status === 422 && Boolean(result.data?.fields?.phone), show(result));
result = await intake(enquiry, INTAKE_TOKEN);
check("intake stores the enquiry", result.status === 200 && result.data?.id === enquiryId, show(result));
result = await intake(enquiry, INTAKE_TOKEN);
check("retrying the same intake is safe", result.status === 200 && result.data?.id === enquiryId, show(result));
result = await intake({ ...enquiry, message: "Different content" }, INTAKE_TOKEN);
check("reusing an intake id for other content is refused", result.status === 409, show(result));

result = await admin.call("/api/enquiries");
check("inbox shows exactly one website enquiry", result.status === 200 && result.data?.enquiries?.length === 1 && result.data.enquiries[0].handled === false, show(result));
result = await admin.call("/api/enquiries", { method: "PATCH", body: { id: enquiryId, handled: true } });
check("website enquiry can be marked handled", result.status === 200 && result.data?.enquiry?.handled === true, show(result));

// --- team
const memberEmail = `member-${randomUUID().slice(0, 8)}@example.com`;
const memberTemp = `temp-${randomUUID()}`;
const memberOwn = `own-${randomUUID()}`;
result = await admin.post("/api/users", { name: "Naledi P", email: memberEmail, role: "member", password: "short" });
check("short temporary password is refused", result.status === 422, show(result));
result = await admin.post("/api/users", { name: "Naledi P", email: memberEmail, role: "member", password: memberTemp });
check("admin creates a team member", result.status === 200 && result.data?.user?.mustChangePassword === true, show(result));
const memberId = result.data?.user?.id;
result = await admin.post("/api/users", { name: "Naledi Again", email: memberEmail.toUpperCase(), role: "member", password: memberTemp });
check("duplicate email is refused", result.status === 409 && result.data?.error === "email-taken", show(result));
result = await admin.call("/api/users");
check("team list never exposes password hashes", result.status === 200 && result.data.users.length === 2 && !JSON.stringify(result.data).includes("scrypt"), show(result));
const adminId = result.data.users.find((user) => user.email === ADMIN_EMAIL.toLowerCase())?.id;

const member = new Client();
result = await member.post("/api/auth/login", { email: memberEmail, password: memberTemp });
check("team member signs in with the temporary password", result.status === 200 && result.data?.user?.mustChangePassword === true, show(result));
result = await member.post("/api/auth/password", { current: memberTemp, next: memberOwn });
check("team member sets their own password", result.status === 200, show(result));
result = await member.call("/api/users");
check("team member cannot list the team", result.status === 403 && result.data?.error === "forbidden", show(result));
result = await member.post("/api/users", { name: "Sneaky", email: "sneaky@example.com", role: "admin", password: memberTemp });
check("team member cannot create accounts", result.status === 403, show(result));
result = await member.call("/api/state");
check("team member can read the workspace", result.status === 200 && result.data?.data?.customers?.length === 1, show(result));
const memberVersion = result.data.version;
result = await put(member, { expectedVersion: memberVersion, patch: { events: [{ id: "e1", title: "Call back" }] } });
check("team member can save", result.status === 200, show(result));
result = await member.post("/api/auth/profile", { name: "  Team Member Renamed  " });
check("team member can change their own display name", result.status === 200 && result.data?.user?.name === "Team Member Renamed", show(result));
result = await member.post("/api/auth/profile", { name: "   " });
check("an empty display name is refused", result.status === 422 && Boolean(result.data?.fields?.name), show(result));
result = await anonymous.post("/api/auth/profile", { name: "Nobody" });
check("anonymous rename is refused", result.status === 401, show(result));
result = await member.call("/api/team");
check("team member sees names but no email addresses", result.status === 200 && result.data?.team?.length === 2 && result.data.team.some((m) => m.name === "Team Member Renamed") && !JSON.stringify(result.data).includes("@"), show(result));
result = await member.post("/api/state/reset", { expectedVersion: memberVersion + 1, data: {} });
check("team member cannot replace the workspace", result.status === 403 && result.data?.error === "forbidden", show(result));
result = await admin.post("/api/state/reset", { expectedVersion: memberVersion, data: {} });
check("a reset from a stale copy is a conflict", result.status === 409, show(result));
result = await admin.post("/api/state/reset", { expectedVersion: memberVersion + 1, data: { seedDay: "2026-12-13", customers: [{ id: "s1", company: "Sample Co" }] } });
check("admin loads sample data", result.status === 200, show(result));
result = await admin.call("/api/state");
check("sample data replaced everything", result.data?.data?.seedDay === "2026-12-13" && result.data?.data?.customers?.[0]?.id === "s1" && result.data?.data?.deals?.length === 0, show(result));
result = await admin.post("/api/state/reset", { expectedVersion: result.data.version, data: {} });
check("admin clears the workspace", result.status === 200, show(result));
result = await admin.call("/api/state");
check("the workspace is empty again", result.data?.data?.seedDay === "" && result.data?.data?.customers?.length === 0, show(result));

result = await admin.call("/api/users", { method: "PATCH", body: { id: adminId, action: "set-active", active: false } });
check("admin cannot deactivate their own account", result.status === 409 && result.data?.error === "self", show(result));
result = await admin.call("/api/users", { method: "PATCH", body: { id: memberId, action: "set-active", active: false } });
check("admin deactivates the team member", result.status === 200 && result.data?.user?.active === false, show(result));
result = await member.call("/api/state");
check("a deactivated member loses access immediately", result.status === 401, show(result));
result = await new Client().post("/api/auth/login", { email: memberEmail, password: memberOwn });
check("a deactivated member cannot sign in", result.status === 401, show(result));
result = await admin.call("/api/users", { method: "PATCH", body: { id: memberId, action: "set-active", active: true } });
check("admin reactivates the team member", result.status === 200 && result.data?.user?.active === true, show(result));
const resetTemp = `reset-${randomUUID()}`;
result = await admin.call("/api/users", { method: "PATCH", body: { id: memberId, action: "reset-password", password: resetTemp } });
check("admin resets a password", result.status === 200, show(result));
result = await new Client().post("/api/auth/login", { email: memberEmail, password: memberOwn });
check("the old password stops working after a reset", result.status === 401, show(result));
result = await new Client().post("/api/auth/login", { email: memberEmail, password: resetTemp });
check("the reset password works and must be changed", result.status === 200 && result.data?.user?.mustChangePassword === true, show(result));

// --- sessions
const secondDevice = new Client();
result = await secondDevice.post("/api/auth/login", { email: ADMIN_EMAIL, password: NEW_ADMIN_PASSWORD });
check("admin signs in on a second device", result.status === 200, show(result));
const stolen = admin.cookie;
result = await admin.post("/api/auth/logout", {});
check("sign-out succeeds", result.status === 200, show(result));
const replay = new Client();
replay.cookie = stolen;
result = await replay.call("/api/state");
check("a signed-out session cookie is dead", result.status === 401, show(result));
result = await secondDevice.call("/api/auth/me");
check("signing out one device leaves the other signed in", result.data?.user?.email === ADMIN_EMAIL.toLowerCase(), show(result));

// --- brute-force limit (uses an address that has no account)
const target = `nobody-${randomUUID().slice(0, 8)}@example.com`;
let limited = 0;
for (let attempt = 1; attempt <= 10; attempt += 1) {
  result = await new Client().post("/api/auth/login", { email: target, password: `guess-number-${attempt}` });
  if (result.status === 429) limited += 1;
  else check(`guess ${attempt} is refused as invalid`, result.status === 401, show(result));
}
check("repeated failed sign-ins are rate limited", limited === 2, `429 count ${limited}`);

console.log(`\n${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
