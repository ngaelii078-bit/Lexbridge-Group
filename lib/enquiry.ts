import { serviceName, type WebsiteEnquiry } from "./shared";
import type { PumpType, Service } from "./types";

/** How the website's service ids line up with the services and lanes used in the pipeline. */
const MAP: Record<string, { service: Service; pumpType: PumpType }> = {
  "nationwide-courier": { service: "Nationwide courier", pumpType: "Domestic" },
  "international-courier": { service: "International courier", pumpType: "International" },
  "international-freight": { service: "Air sea & customs", pumpType: "Freight" },
  customs: { service: "Air sea & customs", pumpType: "Freight" },
  "dedicated-transport": { service: "Transport & warehousing", pumpType: "Freight" },
  warehousing: { service: "Transport & warehousing", pumpType: "Freight" },
  ecommerce: { service: "E-commerce logistics", pumpType: "Domestic" },
  mailroom: { service: "Mailroom management", pumpType: "Domestic" },
};

const KIND: Record<WebsiteEnquiry["kind"], string> = {
  session: "Strategy session request",
  assessment: "Strategic Value Assessment request",
  quote: "Quote request",
};

/** Turns a website enquiry into the starting values of a new pipeline enquiry. */
export function enquiryDraft(e: WebsiteEnquiry) {
  const first = e.services.map((id) => MAP[id]).find(Boolean);
  const names = e.services.map(serviceName);
  return {
    title: names.length ? `${KIND[e.kind]}: ${names[0]}` : KIND[e.kind],
    service: first?.service,
    pumpType: first?.pumpType,
    services: names.join(", "),
  };
}
