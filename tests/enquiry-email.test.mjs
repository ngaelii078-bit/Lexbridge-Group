import { strict as assert } from "node:assert";
import { test } from "node:test";
import { sendEnquiryEmail } from "../lib/enquiry-email.ts";

const email = { apiKey: "server-key", from: "from@example.com", to: "to@example.com", replyTo: "visitor@example.com", subject: "New quote request", text: "Please call", requestId: "example-id" };

test("email notification preserves recipient, reply-to and content", async () => {
  let call;
  await sendEnquiryEmail(email, async (url, options) => { call = { url, options }; return Response.json({ id: "sent" }); });
  assert.equal(call.url, "https://api.resend.com/emails");
  assert.equal(call.options.headers["Idempotency-Key"], "enquiry/example-id");
  assert.deepEqual(JSON.parse(call.options.body), { from: email.from, to: [email.to], reply_to: email.replyTo, subject: email.subject, text: email.text });
});

test("email provider failure is propagated", async () => {
  await assert.rejects(sendEnquiryEmail(email, async () => new Response("failed", { status: 500 })));
});
