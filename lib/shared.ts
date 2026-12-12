/** Types and constants shared by the server and the browser. No server-only imports here. */

/** The first eight ids match the service ids the LexBridge website sends with an enquiry. */
export const SERVICES = [
  { id: "nationwide-courier", name: "Nationwide courier" },
  { id: "international-courier", name: "International courier" },
  { id: "international-freight", name: "International freight, air and sea" },
  { id: "customs", name: "Customs clearing and forwarding" },
  { id: "dedicated-transport", name: "Dedicated transport" },
  { id: "warehousing", name: "3PL warehousing and distribution" },
  { id: "ecommerce", name: "E-commerce logistics and automated systems" },
  { id: "mailroom", name: "Mailroom management" },
  { id: "assessment", name: "Strategic Value Assessment" },
] as const;

export const serviceName = (id: string): string => SERVICES.find((service) => service.id === id)?.name ?? id;

export const STATUSES = [
  { id: "enquiry", label: "Enquiry" },
  { id: "assessment", label: "Assessment" },
  { id: "quoted", label: "Quoted" },
  { id: "po-pending", label: "PO pending" },
  { id: "won", label: "Won" },
  { id: "lost", label: "Lost" },
] as const;

export const COLLECTIONS = ["customers", "deals"] as const;
export type Collection = (typeof COLLECTIONS)[number];

export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 200;

export type Customer = { company: string; contact: string; phone: string; email: string; notes: string };
export type Deal = { title: string; customerId: string; service: string; status: string; notes: string };

export type CrmRecord<T> = {
  collection: Collection;
  id: string;
  data: T;
  version: number;
  createdAt: string;
  updatedAt: string;
};

export type Role = "admin" | "member";
export type User = { id: string; email: string; name: string; role: Role; mustChangePassword: boolean };
export type TeamMember = User & { active: boolean; createdAt: string };

export type EnquiryKind = "session" | "assessment" | "quote";
export type WebsiteEnquiry = {
  id: string;
  kind: EnquiryKind;
  name: string;
  company: string;
  email: string;
  phone: string;
  services: string[];
  message: string;
  handled: boolean;
  createdAt: string;
};
