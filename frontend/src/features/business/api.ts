// The provider's business: Service Provider over REST, plus enable, submit and the enquiry inbox.
import type { EnquiryStatus, HoursRow, RateRow } from "@/features/care/api";
import { useDoc, useDocActions, useDocList, useGetMethod, usePostMethod } from "@/lib/frappe";

export type BusinessStatus = "Draft" | "Submitted" | "Under Review" | "More Info Needed" | "Approved" | "Rejected" | "Suspended";

export type Evidence = {
  name: string;
  evidence_name: string;
  file: string | null;
  review_status: "Pending" | "Accepted" | "Rejected";
  reviewer_note: string | null;
  is_mandatory: 0 | 1;
};

export type ServiceRow = { service: string; duration: string | null; price_from: number; price_to: number | null; is_active?: 0 | 1 };

export type Business = {
  name: string;
  business_name: string;
  category: string;
  status: BusinessStatus;
  accepting_enquiries: 0 | 1;
  phone: string;
  email: string | null;
  area: string;
  areas_served: string | null;
  address: string | null;
  state: string | null;
  pincode: string | null;
  description: string | null;
  services: ServiceRow[];
  rates: RateRow[];
  hours: HoursRow[];
  evidence: Evidence[];
  verification_history: { status: string; reason_code: string | null; note: string | null; changed_on: string }[];
  submitted_on: string | null;
  verified_scope: string | null;
  verified_on: string | null;
  renewal_due_on: string | null;
  decision_note: string | null;
};

export type BusinessDetails = Pick<
  Business,
  "business_name" | "category" | "phone" | "email" | "area" | "areas_served" | "address" | "state" | "pincode" | "description" | "accepting_enquiries"
>;

export type InboxEnquiry = {
  name: string;
  pet_name: string;
  service: string | null;
  message: string;
  preferred_time: string | null;
  status: EnquiryStatus;
  provider_reply: string | null;
  internal_note: string | null;
  appointment_on: string | null;
  creation: string;
  shared: {
    species: string;
    breed: string | null;
    parent_name: string;
    date_of_birth: string | null;
    phone: string | null;
    records: { record_type: string; title: string; record_date: string }[];
  };
};

export const EDITABLE: BusinessStatus[] = ["Draft", "More Info Needed"];
export const missingEvidence = (b: Business) => b.evidence.filter((e) => e.is_mandatory && !e.file).map((e) => e.evidence_name);

const M = "pyaarepets.api.provider.";
export const useBusiness = (name?: string | null) => useDoc<Business>("Service Provider", name);
export const useBusinessActions = () => useDocActions<Business>("Service Provider");
export const useEnableBusiness = () => usePostMethod<{ ok: true }>(`${M}enable_business`);
export const useSubmitApplication = () => usePostMethod<Business>(`${M}submit_application`);
export const useBusinessEnquiries = () => useGetMethod<InboxEnquiry[]>(`${M}list_business_enquiries`);
export const useServices = (category?: string) =>
  useDocList<{ name: string }>(
    "Service",
    { fields: ["name"], filters: [["category", "=", category ?? ""], ["is_active", "=", 1]], orderBy: { field: "name", order: "asc" }, limit: 500 },
    !!category,
  );
