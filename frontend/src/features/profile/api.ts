// Account and profile API (pyaarepets.api.profile). See docs/08_API_DOCUMENTATION.md.
import { useGetMethod, usePostMethod } from "@/lib/frappe";

export type LanguageCode = "en" | "hi" | "gu";

export const LANGUAGES: { code: LanguageCode; label: string }[] = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिन्दी (Hindi)" },
  { code: "gu", label: "ગુજરાતી (Gujarati)" },
];

/** Who is logged in: a Pet Parent, a business, or both. */
export type Account = {
  user: string;
  full_name: string;
  is_pet_parent: boolean;
  is_provider: boolean;
  /** Signed up with Google and hasn't chosen Pet Parent or business yet. */
  needs_setup: boolean;
  business: string | null;
  /** The main business first, then its branches. */
  businesses?: { name: string; business_name: string; area: string; is_branch: 0 | 1; status: string }[];
};

export type Profile = {
  name: string;
  full_name: string;
  email: string;
  email_verified: boolean;
  preferred_language: LanguageCode | null;
  mobile_no: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  profile_image: string | null;
  notify_reminders: boolean;
  notify_enquiries: boolean;
  /** Active pets, their health records, and the sign-up date (for the Account page). */
  pets: number;
  records: number;
  joined: string;
};

export type ProfileChanges = Partial<
  Pick<Profile, "full_name" | "mobile_no" | "address" | "city" | "state" | "pincode" | "notify_reminders" | "notify_enquiries"> & {
    preferred_language: LanguageCode;
  }
>;

const M = "pyaarepets.api.profile.";
export const PROFILE_METHODS = {
  getAccount: `${M}get_account`,
  getProfile: `${M}get_my_profile`,
  updateProfile: `${M}update_my_profile`,
  completeSetup: `${M}complete_setup`,
  requestDeletion: `${M}request_account_deletion`,
} as const;

export const useAccount = (enabled = true) => useGetMethod<Account>(PROFILE_METHODS.getAccount, undefined, enabled);
export const useMyProfile = (enabled = true) => useGetMethod<Profile>(PROFILE_METHODS.getProfile, undefined, enabled);
export const useUpdateProfile = () => usePostMethod<Profile>(PROFILE_METHODS.updateProfile);
export const useCompleteSetup = () => usePostMethod<Account>(PROFILE_METHODS.completeSetup);
/** Deactivates my account now and asks staff to delete my data (Frappe emails a confirmation link). */
export const useRequestDeletion = () => usePostMethod<{ ok: true }>(PROFILE_METHODS.requestDeletion, { revalidate: false });
