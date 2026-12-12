type Email = { apiKey: string; from: string; to: string; replyTo: string; subject: string; text: string; requestId: string };

export async function sendEnquiryEmail(email: Email, request: typeof fetch = fetch): Promise<void> {
  const response = await request("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${email.apiKey}`, "Content-Type": "application/json", "Idempotency-Key": `enquiry/${email.requestId}` },
    body: JSON.stringify({ from: email.from, to: [email.to], reply_to: email.replyTo, subject: email.subject, text: email.text }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("email provider rejected request");
}
