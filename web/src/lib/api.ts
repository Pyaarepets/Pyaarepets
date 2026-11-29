// Typed wrappers for the PyaarePets backend. Keep in sync with docs/08_API_DOCUMENTATION.md.
// These calls are client-agnostic so the React Native app can mirror them (D-009).

import { frappeCall } from "./frappe";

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

const AUTH = "pyaarepets.api.auth";
const PROFILE = "pyaarepets.api.profile";

export const sendOtp = (email: string, purpose: OtpPurpose) =>
  frappeCall<SendOtpResult>(`${AUTH}.send_otp`, { data: { email, purpose } });

export const verifyOtp = (email: string, otp: string) =>
  frappeCall<VerifyOtpResult>(`${AUTH}.verify_otp`, { data: { email, otp } });

export const completeSignup = (input: {
  signup_token: string;
  full_name: string;
  mobile_no: string;
  accept_terms: boolean;
}) =>
  frappeCall<{ status: "logged_in"; user: string }>(`${AUTH}.complete_signup`, {
    data: { ...input, accept_terms: input.accept_terms ? 1 : 0 },
  });

export const getSocialProviders = (redirect_to: string) =>
  frappeCall<SocialProvider[]>(`${AUTH}.get_social_login_providers`, {
    method: "GET",
    data: { redirect_to },
  });

/** Frappe built-in email/password login (password is stored on the standard Frappe User). */
export const loginWithPassword = (usr: string, pwd: string) =>
  frappeCall<string>("login", { data: { usr, pwd } });

/** Frappe built-in logout. */
export const logout = () => frappeCall<unknown>("logout", { method: "POST" });

export const getMyProfile = () => frappeCall<Profile>(`${PROFILE}.get_my_profile`, { method: "GET" });

export const updateMyProfile = (changes: ProfileChanges) =>
  frappeCall<Profile>(`${PROFILE}.update_my_profile`, { data: changes });

export const setPassword = (new_password: string, current_password?: string) =>
  frappeCall<{ ok: true }>(`${PROFILE}.set_password`, {
    data: { new_password, current_password: current_password || undefined },
  });
