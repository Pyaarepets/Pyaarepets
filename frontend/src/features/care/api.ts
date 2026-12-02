// Find care and enquiries API (pyaarepets.api.care, pyaarepets.api.support.report_listing).
import { useGetMethod, usePostMethod } from "@/lib/frappe";

export type Listing = {
  name: string;
  business_name: string;
  category: string;
  area: string;
  areas_served: string | null;
  phone: string;
  description: string | null;
  photo: string | null;
  verified_scope: string | null;
  verified_on: string | null;
  accepting_enquiries: 0 | 1;
  price_from: number | null;
  price_to: number | null;
  services: { service_name: string; duration: string | null; price_from: number; price_to: number | null }[];
  hours: { day: string; opens_at: string | null; closes_at: string | null; is_closed: 0 | 1 }[];
};

export type Category = { name: string; category_name: string; category_name_gu: string | null };

export type EnquiryStatus =
  | "Submitted"
  | "Responded"
  | "Appointment Proposed"
  | "Confirmed"
  | "Completed"
  | "No Show"
  | "Cancelled"
  | "Declined";

export type MyEnquiry = {
  name: string;
  service_provider: string;
  provider_name: string;
  service_name: string | null;
  pet: string;
  pet_name: string;
  message: string;
  preferred_time: string | null;
  status: EnquiryStatus;
  provider_reply: string | null;
  appointment_on: string | null;
  creation: string;
};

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
  send: `${M}send_enquiry`,
  mine: `${M}list_my_enquiries`,
  update: `${M}update_my_enquiry`,
  report: "pyaarepets.api.support.report_listing",
} as const;

export const useCategories = () => useGetMethod<Category[]>(CARE_METHODS.categories);
export const useSearchProviders = (category: string, area: string) =>
  useGetMethod<{ providers: Listing[]; areas: string[] }>(CARE_METHODS.search, {
    category: category || undefined,
    area: area || undefined,
  });
export const useProvider = (name?: string) => useGetMethod<Listing>(CARE_METHODS.provider, { name }, !!name);
export const useMyEnquiries = () => useGetMethod<MyEnquiry[]>(CARE_METHODS.mine);
export const useSendEnquiry = () => usePostMethod<MyEnquiry>(CARE_METHODS.send);
export const useUpdateMyEnquiry = () => usePostMethod<MyEnquiry>(CARE_METHODS.update);
export const useReportListing = () => usePostMethod<{ name: string }>(CARE_METHODS.report);
