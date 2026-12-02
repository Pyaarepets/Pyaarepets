// The provider's own business (pyaarepets.api.provider). See docs/08_API_DOCUMENTATION.md.
import type { EnquiryStatus, Listing } from "@/features/care/api";
import { useGetMethod, usePostMethod } from "@/lib/frappe";

export type BusinessStatus =
  | "Draft"
  | "Submitted"
  | "Under Review"
  | "More Info Needed"
  | "Approved"
  | "Rejected"
  | "Suspended";

export type Evidence = {
  name: string;
  evidence_name: string;
  file: string | null;
  review_status: "Pending" | "Accepted" | "Rejected";
  reviewer_note: string | null;
};

export type Business = Listing & {
  status: BusinessStatus;
  email: string | null;
  address: string | null;
  state: string | null;
  pincode: string | null;
  submitted_on: string | null;
  renewal_due_on: string | null;
  decision_reason_code: string | null;
  decision_note: string | null;
  missing_evidence: string[];
  evidence: Evidence[];
  history: { status: string; reason_code: string | null; note: string | null; changed_on: string }[];
};

export type BusinessDetails = Partial<
  Pick<Business, "business_name" | "category" | "phone" | "email" | "area" | "areas_served" | "address" | "state" | "pincode" | "description" | "accepting_enquiries">
>;
export type ServiceRow = Business["services"][number] & { is_active?: 0 | 1 };
export type HoursRow = Business["hours"][number];

export type BusinessEnquiry = {
  name: string;
  pet: string;
  service_name: string | null;
  message: string;
  preferred_time: string | null;
  status: EnquiryStatus;
  provider_reply: string | null;
  internal_note: string | null;
  appointment_on: string | null;
  creation: string;
  shared: {
    pet_name: string;
    species: string;
    breed: string | null;
    parent_name: string;
    date_of_birth: string | null;
    phone: string | null;
    records: { record_type: string; title: string; record_date: string }[];
  };
};
export type ProviderAction = "reply" | "propose" | "decline" | "complete" | "no_show";

const M = "pyaarepets.api.provider.";
export const BUSINESS_METHODS = {
  get: `${M}get_my_business`,
  save: `${M}save_business`,
  services: `${M}save_services`,
  hours: `${M}save_hours`,
  evidence: `${M}attach_evidence`,
  submit: `${M}submit_application`,
  enquiries: `${M}list_business_enquiries`,
  updateEnquiry: `${M}update_business_enquiry`,
  note: `${M}set_internal_note`,
} as const;

export const useMyBusiness = () => useGetMethod<Business | null>(BUSINESS_METHODS.get);
export const useSaveBusiness = () => usePostMethod<Business>(BUSINESS_METHODS.save);
export const useSaveServices = () => usePostMethod<Business>(BUSINESS_METHODS.services);
export const useSaveHours = () => usePostMethod<Business>(BUSINESS_METHODS.hours);
export const useAttachEvidence = () => usePostMethod<Business>(BUSINESS_METHODS.evidence);
export const useSubmitApplication = () => usePostMethod<Business>(BUSINESS_METHODS.submit);
export const useBusinessEnquiries = (enabled = true) =>
  useGetMethod<BusinessEnquiry[]>(BUSINESS_METHODS.enquiries, undefined, enabled);
export const useUpdateBusinessEnquiry = () => usePostMethod<BusinessEnquiry>(BUSINESS_METHODS.updateEnquiry);
export const useSetInternalNote = () => usePostMethod<{ ok: true }>(BUSINESS_METHODS.note);
