// Typed wrappers for the PyaarePets backend. Keep in sync with docs/08_API_DOCUMENTATION.md.
// These calls are client-agnostic so the React Native app can mirror them (D-009).

import { frappeCall } from "./frappe";

export type AccountType = "Pet Parent" | "Service Provider";
export type Language = "English" | "Hindi" | "Gujarati";

export type SendOtpResult = {
  sent: boolean;
  mobile_no: string;
  expires_in: number;
  resend_after: number;
};

export type VerifyOtpResult =
  | { status: "logged_in"; user: string }
  | { status: "signup_required"; signup_token: string; expires_in: number; mobile_no: string };

export type Profile = {
  account_type: AccountType;
  full_name: string;
  mobile_no: string;
  email: string | null;
  city: string | null;
  address: string | null;
  pincode: string | null;
  preferred_language: Language | null;
  profile_image: string | null;
  has_password: boolean;
  login_methods: { mobile_otp: boolean; email_password: boolean; google: boolean };
};

export type SocialProvider = { name: string; label: string; auth_url: string };

const AUTH = "pyaarepets.api.auth";
const PROFILE = "pyaarepets.api.profile";

export const sendOtp = (mobile_no: string) =>
  frappeCall<SendOtpResult>(`${AUTH}.send_otp`, { data: { mobile_no } });

export const verifyOtp = (mobile_no: string, otp: string) =>
  frappeCall<VerifyOtpResult>(`${AUTH}.verify_otp`, { data: { mobile_no, otp } });

export const completeSignup = (input: {
  signup_token: string;
  full_name: string;
  account_type: AccountType;
  email?: string;
  accept_terms: boolean;
}) =>
  frappeCall<{ status: "logged_in"; user: string }>(`${AUTH}.complete_signup`, {
    data: { ...input, email: input.email || undefined, accept_terms: input.accept_terms ? 1 : 0 },
  });

export const getSocialProviders = (redirect_to: string) =>
  frappeCall<SocialProvider[]>(`${AUTH}.get_social_login_providers`, {
    method: "GET",
    data: { redirect_to },
  });

/** Frappe built-in email/password login. */
export const loginWithPassword = (usr: string, pwd: string) =>
  frappeCall<string>("login", { data: { usr, pwd } });

/** Frappe built-in logout. */
export const logout = () => frappeCall<unknown>("logout", { method: "POST" });

export const getMyProfile = () => frappeCall<Profile>(`${PROFILE}.get_my_profile`, { method: "GET" });

export const updateMyProfile = (
  changes: Partial<Pick<Profile, "full_name" | "city" | "address" | "pincode" | "preferred_language">> & {
    email?: string;
  },
) => frappeCall<Profile>(`${PROFILE}.update_my_profile`, { data: changes });

export const setPassword = (new_password: string, current_password?: string) =>
  frappeCall<{ ok: true }>(`${PROFILE}.set_password`, {
    data: { new_password, current_password: current_password || undefined },
  });
