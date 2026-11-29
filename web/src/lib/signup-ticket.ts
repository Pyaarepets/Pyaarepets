// Hands the short-lived signup ticket (10 min, issued after a verified OTP) from /login to /signup.
// sessionStorage is per-tab and cleared when the tab closes. The ticket only proves phone ownership
// for a number with no account yet, and the server enforces its expiry.

const KEY = "pp_signup_ticket";

export type SignupTicket = { token: string; mobile: string; expiresAt: number };

export function saveSignupTicket(token: string, mobile: string, expiresInSec: number) {
  try {
    const value: SignupTicket = { token, mobile, expiresAt: Date.now() + expiresInSec * 1000 };
    sessionStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // storage unavailable: the user will simply verify again on /signup
  }
}

export function loadSignupTicket(): SignupTicket | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const t = JSON.parse(raw) as SignupTicket;
    if (!t.token || !t.mobile || t.expiresAt < Date.now()) {
      sessionStorage.removeItem(KEY);
      return null;
    }
    return t;
  } catch {
    return null;
  }
}

export function clearSignupTicket() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
