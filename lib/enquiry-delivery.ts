/** Preserve existing email-only deployments; reject partial CRM configuration. */
export function enquiryDeliveryMode(emailReady: boolean, crmFields: (string | undefined)[], organizationIdValid: boolean): "unavailable" | "email" | "crm" {
  if (!emailReady) return "unavailable";
  if (crmFields.every((field) => !field)) return "email";
  if (crmFields.every(Boolean) && organizationIdValid) return "crm";
  return "unavailable";
}

/** Save first: a successful response must always mean the CRM has the enquiry. */
export async function deliverEnquiry(
  persist: () => Promise<void>,
  notify: () => Promise<void>,
): Promise<{ saved: boolean; notified: boolean }> {
  try {
    await persist();
  } catch {
    return { saved: false, notified: false };
  }
  try {
    await notify();
    return { saved: true, notified: true };
  } catch {
    // The CRM remains the source of truth even when the email provider fails.
    return { saved: true, notified: false };
  }
}
