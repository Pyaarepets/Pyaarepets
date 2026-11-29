// Hands the short-lived signup ticket (10 min, issued after a verified email OTP) between steps.
// sessionStorage is per-tab and cleared when the tab closes. The server enforces expiry.

const KEY = "pp_signup_ticket";

export type SignupTicket = { token: string; email: string; expiresAt: number };

export function saveSignupTicket(token: string, email: string, expiresInSec: number) {
  try {
    const value: SignupTicket = { token, email, expiresAt: Date.now() + expiresInSec * 1000 };
    sessionStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // storage unavailable: the user will simply verify again
  }
}

export function loadSignupTicket(): SignupTicket | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const t = JSON.parse(raw) as SignupTicket;
    if (!t.token || !t.email || t.expiresAt < Date.now()) {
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
