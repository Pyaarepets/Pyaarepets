// Auth API (pyaarepets.api.auth). See docs/08_API_DOCUMENTATION.md.
import { useFrappeGetCall } from "frappe-react-sdk";
import { usePostMethod } from "@/lib/frappe";

export type OtpPurpose = "signup" | "login";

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

export type SocialProvider = { name: string; label: string; auth_url: string };

export const AUTH_METHODS = {
  sendOtp: "pyaarepets.api.auth.send_otp",
  verifyOtp: "pyaarepets.api.auth.verify_otp",
  completeSignup: "pyaarepets.api.auth.complete_signup",
  socialProviders: "pyaarepets.api.auth.get_social_login_providers",
} as const;

export const useSendOtp = () => usePostMethod<SendOtpResult>(AUTH_METHODS.sendOtp);
export const useVerifyOtp = () => usePostMethod<VerifyOtpResult>(AUTH_METHODS.verifyOtp);
export const useCompleteSignup = () =>
  usePostMethod<{ status: "logged_in"; user: string }>(AUTH_METHODS.completeSignup);

export const useSocialProviders = (redirectTo: string) =>
  useFrappeGetCall<{ message: SocialProvider[] }>(AUTH_METHODS.socialProviders, { redirect_to: redirectTo });
