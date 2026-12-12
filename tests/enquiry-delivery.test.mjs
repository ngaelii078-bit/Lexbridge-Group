import { strict as assert } from "node:assert";
import { test } from "node:test";
import { deliverEnquiry, enquiryDeliveryMode } from "../lib/enquiry-delivery.ts";

test("keeps email-only delivery until all CRM settings are supplied", () => {
  assert.equal(enquiryDeliveryMode(true, [undefined, undefined, undefined], false), "email");
  assert.equal(enquiryDeliveryMode(true, ["url", undefined, "org"], true), "unavailable");
  assert.equal(enquiryDeliveryMode(true, ["url", "key", "invalid"], false), "unavailable");
  assert.equal(enquiryDeliveryMode(true, ["url", "key", "org"], true), "crm");
  assert.equal(enquiryDeliveryMode(false, ["url", "key", "org"], true), "unavailable");
});

test("records the enquiry before sending its notification", async () => {
  const calls = [];
  const result = await deliverEnquiry(async () => { calls.push("save"); }, async () => { calls.push("email"); });
  assert.deepEqual(calls, ["save", "email"]);
  assert.deepEqual(result, { saved: true, notified: true });
});

test("does not notify or claim success when CRM storage fails", async () => {
  let sent = false;
  const result = await deliverEnquiry(async () => { throw new Error("storage unavailable"); }, async () => { sent = true; });
  assert.equal(sent, false);
  assert.deepEqual(result, { saved: false, notified: false });
});

test("keeps a saved enquiry when email notification fails", async () => {
  const result = await deliverEnquiry(async () => {}, async () => { throw new Error("mail unavailable"); });
  assert.deepEqual(result, { saved: true, notified: false });
});
