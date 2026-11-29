// PyaarePets backend API, called through frappe-react-sdk. Keep in sync with docs/08_API_DOCUMENTATION.md.
// Only Frappe's standard /api/method/... endpoints are used, so the same calls work from the mobile app.

import { useCallback, useContext } from "react";
import { FrappeContext, useFrappeGetCall, useFrappePostCall } from "frappe-react-sdk";

export type OtpPurpose = "signup" | "login";
export type LanguageCode = "en" | "hi" | "gu";

export const LANGUAGES: { code: LanguageCode; label: string }[] = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिन्दी (Hindi)" },
  { code: "gu", label: "ગુજરાતી (Gujarati)" },
];

export type SendOtpResult = {
  sent: boolean;
  email: string;
  purpose: OtpPurpose;
  expires_in: number;
  resend_after: number;
};

export type VerifyOtpResult =
  | { status: "logged_in"; user: string }
  | { status: "signup_required"; signup_token: string; expires_in: number; email: string };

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

export type SocialProvider = { name: string; label: string; auth_url: string };

export const METHODS = {
  sendOtp: "pyaarepets.api.auth.send_otp",
  verifyOtp: "pyaarepets.api.auth.verify_otp",
  completeSignup: "pyaarepets.api.auth.complete_signup",
  socialProviders: "pyaarepets.api.auth.get_social_login_providers",
  getProfile: "pyaarepets.api.profile.get_my_profile",
  updateProfile: "pyaarepets.api.profile.update_my_profile",
  setPassword: "pyaarepets.api.profile.set_password",
} as const;

/** useFrappePostCall, but `call()` resolves with Frappe's `message` (the method's return value). */
function usePostMethod<T>(method: string) {
  const post = useFrappePostCall<{ message: T }>(method);
  const { call: rawCall } = post;
  const call = useCallback(
    async (params: Record<string, unknown>) => (await rawCall(params)).message,
    [rawCall],
  );
  return { ...post, call };
}

export const useSendOtp = () => usePostMethod<SendOtpResult>(METHODS.sendOtp);
export const useVerifyOtp = () => usePostMethod<VerifyOtpResult>(METHODS.verifyOtp);
export const useCompleteSignup = () => usePostMethod<{ status: "logged_in"; user: string }>(METHODS.completeSignup);
export const useUpdateProfile = () => usePostMethod<Profile>(METHODS.updateProfile);
export const useSetPassword = () => usePostMethod<{ ok: true }>(METHODS.setPassword);

export const useSocialProviders = (redirectTo: string) =>
  useFrappeGetCall<{ message: SocialProvider[] }>(METHODS.socialProviders, { redirect_to: redirectTo });

export const useMyProfile = () =>
  useFrappeGetCall<{ message: Profile }>(METHODS.getProfile, undefined, METHODS.getProfile, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });

/** Frappe's built-in auth (email/password login, logout) from the FrappeProvider. */
export function useFrappeAuthApi() {
  const ctx = useContext(FrappeContext);
  if (!ctx) throw new Error("FrappeProvider is missing");
  return ctx.auth;
}
