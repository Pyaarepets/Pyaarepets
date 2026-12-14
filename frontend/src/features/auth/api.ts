// Auth API (pyaarepets.api.auth). See docs/08_API_DOCUMENTATION.md.
import { useFrappeGetCall } from "frappe-react-sdk";
import { usePostMethod } from "@/lib/frappe";

export type OtpPurpose = "signup" | "reset";

export type AccountType = "Pet Parent" | "Service Provider";
export const ACCOUNT_TYPES: { value: AccountType; label: string }[] = [
  { value: "Pet Parent", label: "Pet Parent" },
  { value: "Service Provider", label: "Pet-care business" },
];

export type SendOtpResult = {
  sent: boolean;
  email: string;
  purpose: OtpPurpose;
  expires_in: number;
  resend_after: number;
};

export type VerifyOtpResult =
  | { status: "signup_required"; signup_token: string; expires_in: number; email: string }
  | { status: "reset_allowed"; reset_key: string };

export type SocialProvider = { name: string; label: string; auth_url: string };

export const AUTH_METHODS = {
  sendOtp: "pyaarepets.api.auth.send_otp",
  verifyOtp: "pyaarepets.api.auth.verify_otp",
  completeSignup: "pyaarepets.api.auth.complete_signup",
  socialProviders: "pyaarepets.api.auth.get_social_login_providers",
  accountExists: "pyaarepets.api.auth.account_exists",
  updatePassword: "frappe.core.doctype.user.user.update_password",
} as const;

export const useSendOtp = () => usePostMethod<SendOtpResult>(AUTH_METHODS.sendOtp);
export const useVerifyOtp = () => usePostMethod<VerifyOtpResult>(AUTH_METHODS.verifyOtp);
/** After a failed login: does any account use this email? */
export const useAccountExists = () => usePostMethod<{ exists: boolean }>(AUTH_METHODS.accountExists);
export const useCompleteSignup = () =>
  usePostMethod<{ status: "logged_in"; user: string }>(AUTH_METHODS.completeSignup);

/** Frappe's own update_password with a reset key; logs the user in and returns where to go. */
export const useUpdatePassword = () => usePostMethod<string>(AUTH_METHODS.updatePassword);

export const useSocialProviders = (redirectTo: string) =>
  useFrappeGetCall<{ message: SocialProvider[] }>(AUTH_METHODS.socialProviders, { redirect_to: redirectTo });
