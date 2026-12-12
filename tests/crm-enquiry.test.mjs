import { strict as assert } from "node:assert";
import { test } from "node:test";
import { saveCrmEnquiry } from "../lib/crm-enquiry.ts";

const id = "b38fe26a-f4a8-4701-bac8-744848681dd8";
const config = { url: "https://project.supabase.co", serviceRoleKey: "server-secret", organizationId: "6a26e7d7-0774-44b1-8f5d-4dd5a672e142" };
const enquiry = { kind: "quote", name: "Example Person", company: "Example Ltd", email: "test@example.com", phone: "+27821234567", services: ["customs"], message: "Please call", website: "" };

test("submits the enquiry to the server-only RPC with an idempotency key", async () => {
  let call;
  await saveCrmEnquiry(config, id, enquiry, async (url, options) => { call = { url: String(url), options }; return Response.json(id); });
  assert.equal(call.url, "https://project.supabase.co/rest/v1/rpc/submit_website_enquiry");
  assert.equal(call.options.headers.Authorization, "Bearer server-secret");
  const body = JSON.parse(call.options.body);
  assert.equal(body.enquiry_id, id);
  assert.equal(body.target_org, config.organizationId);
  assert.equal(body.submitted_phone, enquiry.phone);
  assert.deepEqual(body.submitted_services, ["customs"]);
  assert.equal("website" in body, false);
  assert.equal(JSON.stringify(body).includes(config.serviceRoleKey), false);
});

test("rejects failed or unconfirmed database responses", async () => {
  await assert.rejects(saveCrmEnquiry(config, id, enquiry, async () => new Response("error", { status: 500 })));
  await assert.rejects(saveCrmEnquiry(config, id, enquiry, async () => Response.json("different-id")));
});

test("never sends the secret over an insecure database URL", async () => {
  let called = false;
  await assert.rejects(saveCrmEnquiry({ ...config, url: "http://project.example" }, id, enquiry, async () => { called = true; return Response.json(id); }));
  assert.equal(called, false);
});
