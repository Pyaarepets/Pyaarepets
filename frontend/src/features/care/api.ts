// Find care and enquiries: public listings (pyaarepets.api.care) and Service Enquiry over REST.
import { useDocActions, useDocList, useGetMethod, usePostMethod } from "@/lib/frappe";

export type ProviderCard = {
  name: string;
  business_name: string;
  categories: string[];
  area: string;
  accepting_enquiries: 0 | 1;
  /** Lowest price on the rate card. */
  price_from: number | null;
  verified?: boolean;
};

export type RateRow = {
  service: string;
  breed: string | null;
  amount: number;
  price_type?: "Fixed" | "Starting from" | "Custom quote";
  pet_type?: "All" | "Dog" | "Cat";
  duration_minutes?: number | null;
  description?: string | null;
  home_service?: 0 | 1;
  is_inactive?: 0 | 1;
};
export type HoursRow = { day: string; opens_at: string | null; closes_at: string | null; is_closed: 0 | 1; break_from?: string | null; break_to?: string | null };
export type Holiday = { holiday_date: string; reason?: string | null };

export type Listing = Omit<ProviderCard, "price_from"> & {
  areas_served: string | null;
  phone: string;
  description: string | null;
  photo: string | null;
  verified_on: string | null;
  gallery?: string[];
  holidays?: Holiday[];
  landmark?: string | null;
  service_radius_km?: number | null;
  answers?: { question: string; answer: string }[];
  other_branches?: { name: string; business_name: string; area: string }[];
  subcategories?: string[];
  whatsapp?: string | null;
  website?: string | null;
  instagram?: string | null;
  facebook?: string | null;
  home_visit?: 0 | 1;
  doorstep_delivery?: 0 | 1;
  store_pickup?: 0 | 1;
  latitude?: number | null;
  longitude?: number | null;
  consultation_fee?: number | null;
  online_consultation?: 0 | 1;
  emergency_service?: 0 | 1;
  rates: RateRow[];
  hours: HoursRow[];
};

export type Category = { name: string; category_name_gu: string | null };

export type EnquiryStatus =
  | "Submitted"
  | "Responded"
  | "Appointment Proposed"
  | "Confirmed"
  | "Completed"
  | "No Show"
  | "Cancelled"
  | "Declined";

export type Enquiry = {
  name: string;
  service_provider: string;
  provider_name: string;
  service: string | null;
  pet: string;
  pet_name: string;
  message: string;
  preferred_time: string | null;
  status: EnquiryStatus;
  provider_reply: string | null;
  appointment_on: string | null;
  creation: string;
  share_age: 0 | 1;
  share_vaccinations: 0 | 1;
  share_allergies: 0 | 1;
  share_phone: 0 | 1;
  internal_note?: string | null;
};

export type EnquiryAction = "reply" | "propose" | "decline" | "complete" | "no_show" | "confirm" | "cancel";

export const ENQUIRY_SHARE_FIELDS = [
  { field: "share_age", label: "Age" },
  { field: "share_vaccinations", label: "Vaccinations" },
  { field: "share_allergies", label: "Allergies & conditions" },
  { field: "share_phone", label: "Your phone number" },
] as const;

export const REPORT_REASONS = ["Misleading information", "Inappropriate conduct", "Not a real business", "Other"];

const M = "pyaarepets.api.care.";
export const CARE_METHODS = {
  categories: `${M}list_categories`,
  search: `${M}search_providers`,
  provider: `${M}get_provider`,
  updateEnquiry: `${M}update_enquiry`,
  report: "pyaarepets.api.support.report_listing",
} as const;

export const useCategories = () => useGetMethod<Category[]>(CARE_METHODS.categories);
/** Approved providers by category, area and business name; the last results stay shown while new ones load. */
export const useSearchProviders = (category: string, area: string, query = "") =>
  useGetMethod<{ providers: ProviderCard[]; areas: string[] }>(
    CARE_METHODS.search,
    { category: category || undefined, area: area || undefined, query: query.trim() || undefined },
    true,
    true,
  );
export const useProvider = (name?: string) => useGetMethod<Listing>(CARE_METHODS.provider, { name }, !!name);
export const useReportListing = () => usePostMethod<{ name: string }>(CARE_METHODS.report);

export const useMyEnquiries = (enabled = true) =>
  useDocList<Enquiry>(
    "Service Enquiry",
    {
      fields: ["name", "service_provider", "provider_name", "service", "pet", "pet_name", "status", "provider_reply", "appointment_on", "creation"],
      orderBy: { field: "modified", order: "desc" },
      limit: 200,
    },
    enabled,
  );
export const useEnquiryActions = () => useDocActions<Enquiry>("Service Enquiry");
/** Status changes for either side; the server checks who may do what. */
export const useUpdateEnquiry = () => usePostMethod<Enquiry>(CARE_METHODS.updateEnquiry);
