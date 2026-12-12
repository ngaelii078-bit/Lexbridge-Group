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
check("page loads", result.status === 200 && String(result.data).includes("LexBridge CRM"), String(result.status));
check("page sends a CSP", (result.headers.get("content-security-policy") ?? "").includes("frame-ancestors 'none'"));
check("page forbids framing", result.headers.get("x-frame-options") === "DENY");
check("page is not indexable", (result.headers.get("x-robots-tag") ?? "").includes("noindex"));

result = await anonymous.call("/api/auth/me");
check("anonymous me has no user and setup is complete", result.status === 200 && result.data?.user === null && result.data?.needsSetup === false, show(result));

for (const [method, path] of [["GET", "/api/records?collection=customers"], ["GET", "/api/enquiries"], ["GET", "/api/users"]]) {
  result = await anonymous.call(path, { method });
  check(`anonymous ${method} ${path} is refused`, result.status === 401, show(result));
}
result = await anonymous.post("/api/records", { collection: "customers", id: randomUUID(), data: {}, expectedVersion: null });
check("anonymous write is refused", result.status === 401, show(result));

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

result = await admin.call("/api/records?collection=customers");
check("data is locked until the temporary password is changed", result.status === 403 && result.data?.error === "password-change-required", show(result));

result = await admin.post("/api/auth/password", { current: ADMIN_PASSWORD, next: "short" });
check("short new password is refused", result.status === 422, show(result));
result = await admin.post("/api/auth/password", { current: "not-the-current-password", next: NEW_ADMIN_PASSWORD });
check("wrong current password is refused", result.status === 422 && Boolean(result.data?.fields?.current), show(result));
result = await admin.post("/api/auth/password", { current: ADMIN_PASSWORD, next: NEW_ADMIN_PASSWORD });
check("password change succeeds", result.status === 200 && result.data?.user?.mustChangePassword === false, show(result));

// --- customers
result = await admin.call("/api/records?collection=customers");
check("customer list starts empty", result.status === 200 && result.data?.records?.length === 0 && result.data?.hasMore === false, show(result));

const customerId = randomUUID();
const customer = { company: "  Acme Freight  ", contact: "Thandi M", phone: "011 555 0100", email: "Thandi@Example.com", notes: "", role: "admin" };
result = await admin.post("/api/records", { collection: "customers", id: customerId, data: customer, expectedVersion: null });
check("customer is created at version 1", result.status === 200 && result.data?.record?.version === 1, show(result));
check("input is trimmed and normalised", result.data?.record?.data?.company === "Acme Freight" && result.data?.record?.data?.email === "thandi@example.com");
check("unknown fields are dropped", result.data?.record?.data?.role === undefined);

result = await admin.post("/api/records", { collection: "customers", id: customerId, data: customer, expectedVersion: null });
check("re-creating the same id is a conflict, not a duplicate", result.status === 409 && result.data?.error === "conflict", show(result));

result = await admin.post("/api/records", { collection: "customers", id: randomUUID(), data: { company: "", contact: "x", phone: "1" }, expectedVersion: null });
check("invalid customer is refused with field errors", result.status === 422 && Boolean(result.data?.fields?.company), show(result));

result = await admin.post("/api/records", { collection: "customers", id: "not-a-uuid", data: customer, expectedVersion: null });
check("non-UUID record id is refused", result.status === 400, show(result));

result = await admin.post("/api/records", { collection: "users", id: randomUUID(), data: customer, expectedVersion: null });
check("unknown collection is refused", result.status === 400, show(result));

result = await admin.post("/api/records", { collection: "customers", id: customerId, data: { ...customer, phone: "011 555 0199" }, expectedVersion: 1 });
check("update with the current version succeeds", result.status === 200 && result.data?.record?.version === 2, show(result));
result = await admin.post("/api/records", { collection: "customers", id: customerId, data: { ...customer, phone: "000" }, expectedVersion: 1 });
check("update from a stale version is a conflict", result.status === 409, show(result));

const racers = await Promise.all(
  ["A", "B"].map((tag) => admin.post("/api/records", { collection: "customers", id: customerId, data: { ...customer, contact: `Racer ${tag}` }, expectedVersion: 2 })),
);
check("two simultaneous edits: exactly one wins", racers.map((r) => r.status).sort().join(",") === "200,409", racers.map((r) => r.status).join(","));

result = await admin.post("/api/records", { collection: "customers", id: randomUUID(), data: { ...customer, notes: "x".repeat(400_000) }, expectedVersion: null });
check("oversized request is refused", result.status === 413, String(result.status));

result = await admin.post("/api/records", { collection: "customers", id: randomUUID(), data: customer, expectedVersion: null }, { Origin: "https://evil.example" });
check("cross-site write is refused even with a valid session", result.status === 403 && result.data?.error === "forbidden-origin", show(result));

result = await admin.post("/api/records", { collection: "customers", id: randomUUID(), data: { ...customer, company: "Same Origin Ltd" }, expectedVersion: null }, { Origin: BASE });
check("same-origin write is accepted", result.status === 200, show(result));

// --- enquiries (deals)
const dealId = randomUUID();
const deal = { title: "Weekly JHB to CPT pallets", customerId, service: "dedicated-transport", status: "enquiry", notes: "" };
result = await admin.post("/api/records", { collection: "deals", id: randomUUID(), data: { ...deal, customerId: randomUUID() }, expectedVersion: null });
check("enquiry for an unknown customer is refused", result.status === 422 && Boolean(result.data?.fields?.customerId), show(result));
result = await admin.post("/api/records", { collection: "deals", id: randomUUID(), data: { ...deal, service: "teleportation" }, expectedVersion: null });
check("enquiry with an unknown service is refused", result.status === 422, show(result));
result = await admin.post("/api/records", { collection: "deals", id: dealId, data: deal, expectedVersion: null });
check("enquiry is created", result.status === 200 && result.data?.record?.version === 1, show(result));
result = await admin.post("/api/records", { collection: "deals", id: dealId, data: { ...deal, status: "quoted" }, expectedVersion: 1 });
check("enquiry status can be changed", result.status === 200 && result.data?.record?.data?.status === "quoted", show(result));

result = await admin.call("/api/records?collection=customers");
const liveCustomer = result.data.records.find((record) => record.id === customerId);
check("customer list returns the saved customer", Boolean(liveCustomer) && result.data.records.length === 2, show(result));
result = await admin.call("/api/records?collection=customers&limit=1");
check("paging reports that more records exist", result.status === 200 && result.data?.records?.length === 1 && result.data?.hasMore === true, show(result));
result = await admin.call("/api/records?collection=customers&limit=1&offset=1");
check("the last page reports no more records", result.status === 200 && result.data?.records?.length === 1 && result.data?.hasMore === false, show(result));

result = await admin.call("/api/records", { method: "DELETE", body: { collection: "customers", id: customerId, expectedVersion: liveCustomer.version } });
check("a customer with enquiries cannot be deleted", result.status === 409 && result.data?.error === "in-use", show(result));
result = await admin.call("/api/records", { method: "DELETE", body: { collection: "deals", id: dealId, expectedVersion: 1 } });
check("deleting from a stale version is a conflict", result.status === 409, show(result));
result = await admin.call("/api/records", { method: "DELETE", body: { collection: "deals", id: dealId, expectedVersion: 2 } });
check("enquiry is deleted", result.status === 204, show(result));
result = await admin.call("/api/records", { method: "DELETE", body: { collection: "customers", id: customerId, expectedVersion: liveCustomer.version } });
check("customer is deleted once it has no enquiries", result.status === 204, show(result));

result = await admin.call("/api/records?collection=customers&limit=5000");
check("oversized page is refused", result.status === 400, show(result));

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
result = await member.call("/api/records?collection=customers");
check("team member can read records", result.status === 200, show(result));

result = await admin.call("/api/users", { method: "PATCH", body: { id: adminId, action: "set-active", active: false } });
check("admin cannot deactivate their own account", result.status === 409 && result.data?.error === "self", show(result));
result = await admin.call("/api/users", { method: "PATCH", body: { id: memberId, action: "set-active", active: false } });
check("admin deactivates the team member", result.status === 200 && result.data?.user?.active === false, show(result));
result = await member.call("/api/records?collection=customers");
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
result = await replay.call("/api/records?collection=customers");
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
