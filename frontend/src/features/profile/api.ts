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
  pincode: string | null;
  profile_image: string | null;
  has_password: boolean;
  login_methods: { email_otp: boolean; email_password: boolean; google: boolean; mobile_otp: boolean };
};

export type ProfileChanges = Partial<
  Pick<Profile, "full_name" | "mobile_no" | "address" | "city" | "pincode"> & { preferred_language: LanguageCode }
>;

export const PROFILE_METHODS = {
  getProfile: "pyaarepets.api.profile.get_my_profile",
  updateProfile: "pyaarepets.api.profile.update_my_profile",
  setPassword: "pyaarepets.api.profile.set_password",
} as const;

export const useMyProfile = () =>
  useFrappeGetCall<{ message: Profile }>(PROFILE_METHODS.getProfile, undefined, PROFILE_METHODS.getProfile, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });

export const useUpdateProfile = () => usePostMethod<Profile>(PROFILE_METHODS.updateProfile);
export const useSetPassword = () => usePostMethod<{ ok: true }>(PROFILE_METHODS.setPassword);
