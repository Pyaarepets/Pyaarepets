// The provider's business: Service Provider over REST, plus enable, submit and the enquiry inbox.
import type { EnquiryStatus, HoursRow, RateRow, Holiday } from "@/features/care/api";
import { useDoc, useDocActions, useDocList, useGetMethod, usePostMethod } from "@/lib/frappe";

export type BusinessStatus = "Draft" | "Submitted" | "Under Review" | "More Info Needed" | "Approved" | "Rejected" | "Suspended";

export type Evidence = {
  name: string;
  evidence_name: string;
  file: string | null;
  review_status: "Pending" | "Accepted" | "Rejected" | "Expired";
  expires_on?: string | null;
  reviewer_note: string | null;
  is_mandatory: 0 | 1;
};

export type Business = {
  name: string;
  business_name: string;
  categories: { service_category: string }[];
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
  subcategories?: { service_subcategory: string }[];
  answers?: Answer[];
  gallery?: { name?: string; image: string }[];
  owner_name?: string | null;
  established_year?: number | null;
  whatsapp?: string | null;
  website?: string | null;
  instagram?: string | null;
  facebook?: string | null;
  city?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  home_visit?: 0 | 1;
  doorstep_delivery?: 0 | 1;
  store_pickup?: 0 | 1;
  rates: RateRow[];
  hours: HoursRow[];
  holidays?: Holiday[];
  alt_contact_name?: string | null;
  alt_contact_phone?: string | null;
  employee_count?: number | null;
  landmark?: string | null;
  service_radius_km?: number | null;
  evidence: Evidence[];
  verification_history: { status: string; reason_code: string | null; note: string | null; changed_on: string }[];
  submitted_on: string | null;
  verified_on: string | null;
  decision_note: string | null;
};

export type BusinessDetails = Pick<
  Business,
  | "alt_contact_name" | "alt_contact_phone" | "employee_count" | "landmark" | "service_radius_km"
  | "subcategories" | "answers" | "owner_name" | "established_year" | "whatsapp" | "website" | "instagram" | "facebook" | "city"
  | "latitude" | "longitude" | "home_visit" | "doorstep_delivery" | "store_pickup"
  | "business_name" | "categories" | "phone" | "email" | "area" | "areas_served" | "address" | "state" | "pincode" | "description" | "accepting_enquiries"
>;

export type InboxEnquiry = {
  service_provider?: string;
  branch?: string | null;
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
export const useSubmitApplication = () => usePostMethod<Business>(`${M}submit_application`);
export const useBusinessEnquiries = (enabled = true, params?: { business?: string; closed_limit?: number; enquiry?: string }) =>
  useGetMethod<InboxEnquiry[]>(`${M}list_business_enquiries`, params, enabled);
export type Question = { parent: string; question: string; answer_type: "Text" | "Number" | "Yes/No" };
export type Answer = { category: string; question: string; answer: string };
export const useCategoryQuestions = (categories: string[]) =>
  useGetMethod<Question[]>(`${M}get_category_questions`, { categories: JSON.stringify(categories) }, categories.length > 0);
export const categoryNames = (b: Pick<Business, "categories">) => b.categories.map((c) => c.service_category);
export const useServices = (categories: string[]) =>
  useDocList<{ name: string }>(
    "Service",
    { fields: ["name"], filters: [["category", "in", categories], ["is_active", "=", 1]], orderBy: { field: "name", order: "asc" }, limit: 500 },
    categories.length > 0,
  );

/** Enquiry statuses in a business's words. */
export const STATUS_LABELS: Record<EnquiryStatus, string> = {
  Submitted: "Needs your reply",
  Responded: "You replied",
  "Appointment Proposed": "Waiting for parent",
  Confirmed: "Confirmed",
  Completed: "Completed",
  "No Show": "Didn't turn up",
  Declined: "Declined",
  Cancelled: "Cancelled by parent",
};

/** The Inbox page that shows this enquiry, open. Confirmed ones are on the Appointments tab. */
export const inboxLink = (e: { name: string; status: EnquiryStatus }) =>
  `/business/enquiries?${e.status === "Confirmed" ? "tab=appointments&" : ""}enquiry=${encodeURIComponent(e.name)}`;

export type ReportRow = {
  branch?: string | null;
  name: string;
  pet_name: string;
  parent_name: string;
  species: string | null;
  breed: string | null;
  service: string | null;
  status: EnquiryStatus;
  received: string;
  appointment_on: string | null;
};

export type ReportSummary = {
  enquiries: number;
  appointments: number;
  completed: number;
  no_shows: number;
  declined: number;
  cancelled: number;
  converted: number;
};

export type Breakdown = { label: string; enquiries: number; appointments: number };

export type BusinessReport = {
  summary: ReportSummary;
  by_month: { month: string; enquiries: number; appointments: number; completed: number; no_shows: number }[];
  by_service: Breakdown[];
  by_breed: Breakdown[];
  by_branch?: Breakdown[];
  rows: ReportRow[];
  options: Record<"status" | "service" | "species" | "breed", string[]>;
};

export type ReportFilters = { from_date: string; to_date: string; status?: string; service?: string; species?: string; breed?: string; business?: string };

export type BusinessDashboard = {
  today: { appointments: ReportRow[]; new: number; waiting: ReportRow[] };
  month: ReportSummary;
  last_month: ReportSummary;
  top_services: Breakdown[];
  upcoming: ReportRow[];
};

export const useBusinessDashboard = (business?: string) =>
  useGetMethod<BusinessDashboard>(`${M}get_business_dashboard`, business ? { business } : undefined);
export const useBusinessReport = (filters: ReportFilters, enabled = true) =>
  useGetMethod<BusinessReport>(`${M}get_business_report`, filters, enabled, true);

export const useSubcategories = (categories: string[]) =>
  useDocList<{ name: string }>(
    "Service Subcategory",
    { fields: ["name"], filters: [["category", "in", categories], ["is_active", "=", 1]], orderBy: { field: "name", order: "asc" }, limit: 200 },
    categories.length > 0,
  );
export const useMapsKey = () => useGetMethod<string | null>(`${M}get_maps_key`);
