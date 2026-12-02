// Profile API (pyaarepets.api.profile). See docs/08_API_DOCUMENTATION.md.
import { useFrappeGetCall } from "frappe-react-sdk";
import { usePostMethod } from "@/lib/frappe";

export type LanguageCode = "en" | "hi" | "gu";

export const LANGUAGES: { code: LanguageCode; label: string }[] = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिन्दी (Hindi)" },
  { code: "gu", label: "ગુજરાતી (Gujarati)" },
];

export type Profile = {
  name: string;
  full_name: string;
  email: string;
  email_verified: boolean;
  mobile_no: string;
  mobile_verified: boolean;
  preferred_language: LanguageCode | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  profile_image: string | null;
  has_password: boolean;
  login_methods: { email_otp: boolean; email_password: boolean; google: boolean; mobile_otp: boolean };
  accepted_terms_on: string | null;
  privacy_accepted_on: string | null;
  marketing_consent: boolean;
  marketing_consent_on: string | null;
  notify_reminders: boolean;
  notify_enquiries: boolean;
  onboarding_complete: boolean;
  /** The user's own Service Provider (business application), if any. */
  business: string | null;
};

export type ProfileChanges = Partial<
  Pick<
    Profile,
    "full_name" | "mobile_no" | "address" | "city" | "state" | "pincode" | "marketing_consent" | "notify_reminders" | "notify_enquiries"
  > & { preferred_language: LanguageCode }
>;

export type Onboarding = {
  full_name: string;
  city: string;
  accept_terms: boolean;
  accept_privacy: boolean;
  marketing_consent: boolean;
};

export const PROFILE_METHODS = {
  getProfile: "pyaarepets.api.profile.get_my_profile",
  updateProfile: "pyaarepets.api.profile.update_my_profile",
  setPassword: "pyaarepets.api.profile.set_password",
  completeOnboarding: "pyaarepets.api.profile.complete_onboarding",
  signOutEverywhere: "pyaarepets.api.profile.sign_out_everywhere",
} as const;

export const useMyProfile = () =>
  useFrappeGetCall<{ message: Profile }>(PROFILE_METHODS.getProfile, undefined, PROFILE_METHODS.getProfile, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });

export const useUpdateProfile = () => usePostMethod<Profile>(PROFILE_METHODS.updateProfile);
export const useSetPassword = () => usePostMethod<{ ok: true }>(PROFILE_METHODS.setPassword);
export const useCompleteOnboarding = () => usePostMethod<Profile>(PROFILE_METHODS.completeOnboarding);
export const useSignOutEverywhere = () => usePostMethod<{ ok: true }>(PROFILE_METHODS.signOutEverywhere);
