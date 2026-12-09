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
};

export type Profile = {
  name: string;
  full_name: string;
  email: string;
  email_verified: boolean;
  preferred_language: LanguageCode | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  profile_image: string | null;
  has_password: boolean;
  notify_reminders: boolean;
  notify_enquiries: boolean;
  /** Active pets, their health records, and the sign-up date (for the Account page). */
  pets: number;
  records: number;
  joined: string;
};

export type ProfileChanges = Partial<
  Pick<Profile, "full_name" | "address" | "city" | "state" | "pincode" | "notify_reminders" | "notify_enquiries"> & {
    preferred_language: LanguageCode;
  }
>;

const M = "pyaarepets.api.profile.";
export const PROFILE_METHODS = {
  getAccount: `${M}get_account`,
  getProfile: `${M}get_my_profile`,
  updateProfile: `${M}update_my_profile`,
  setPassword: `${M}set_password`,
  completeSetup: `${M}complete_setup`,
} as const;

export const useAccount = (enabled = true) => useGetMethod<Account>(PROFILE_METHODS.getAccount, undefined, enabled);
export const useMyProfile = (enabled = true) => useGetMethod<Profile>(PROFILE_METHODS.getProfile, undefined, enabled);
export const useUpdateProfile = () => usePostMethod<Profile>(PROFILE_METHODS.updateProfile);
export const useSetPassword = () => usePostMethod<{ ok: true }>(PROFILE_METHODS.setPassword);
export const useCompleteSetup = () => usePostMethod<Account>(PROFILE_METHODS.completeSetup);
