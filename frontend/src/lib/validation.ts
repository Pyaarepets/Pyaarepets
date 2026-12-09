// Client-side validation mirrors the backend rules for fast feedback only.
// The Frappe backend re-validates everything and is the source of truth (D-009).

const SEPARATORS = /[\s\-().]/g;
const INDIAN_MOBILE = /^[6-9]\d{9}$/;

/** Returns "+91XXXXXXXXXX" or null. Mirrors pyaarepets/utils/phone.py. */
export function normalizeIndianMobile(raw: string): string | null {
  let value = raw.trim().replace(SEPARATORS, "");
  if (value.startsWith("+91")) value = value.slice(3);
  else if (value.startsWith("0091")) value = value.slice(4);
  else if (value.length === 12 && value.startsWith("91")) value = value.slice(2);
  else if (value.length === 11 && value.startsWith("0")) value = value.slice(1);
  return INDIAN_MOBILE.test(value) ? `+91${value}` : null;
}

/** "+919876543210" → "+91 98765 43210"; anything else (e.g. a landline) is shown as entered. */
export function formatMobileForDisplay(mobile: string): string {
  if (!/^\+91\d{10}$/.test(mobile)) return mobile;
  const digits = mobile.replace(/^\+91/, "");
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
}

export const isValidOtp = (otp: string) => /^\d{6}$/.test(otp);

export const isValidPincode = (pin: string) => /^[1-9]\d{5}$/.test(pin.trim());

export const isValidEmail = (email: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());

export function cleanFullName(name: string): string {
  return name.split(/\s+/).filter(Boolean).join(" ");
}

export const isValidFullName = (name: string) => {
  const n = cleanFullName(name);
  return n.length >= 2 && n.length <= 80;
};

/** Only same-site relative paths are allowed as post-login redirects. */
export function safeRedirect(path: string | null | undefined, fallback = "/home"): string {
  if (!path || !path.startsWith("/") || path.startsWith("//") || path.includes("\\")) {
    return fallback;
  }
  return path;
}

/** Returns a copy of `errors` without `key` (clears a field's error as the user edits it). */
export function withoutKey<T extends Record<string, unknown>>(errors: T, key: string): T {
  const copy = { ...errors };
  delete copy[key];
  return copy;
}

export const MIN_PASSWORD_LENGTH = 8;
export const passwordError = (password: string) =>
  password.length < MIN_PASSWORD_LENGTH ? `Use at least ${MIN_PASSWORD_LENGTH} characters.` : null;
