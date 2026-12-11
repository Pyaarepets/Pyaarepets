import { isValidPincode, normalizeIndianMobile } from "@/lib/validation";

/** Optional mobile and address, used at sign-up and on My profile. */
export type Contact = { mobile_no: string; address: string; city: string; state: string; pincode: string };

export const contactFromProfile = (p: Partial<Record<keyof Contact, string | null>> = {}): Contact => ({
  mobile_no: (p.mobile_no ?? "").replace(/^\+91/, ""),
  address: p.address ?? "",
  city: p.city ?? "",
  state: p.state ?? "Gujarat",
  pincode: p.pincode ?? "",
});

/** Field errors for what was filled in; empty fields are fine. */
export function contactErrors(c: Contact): Partial<Record<keyof Contact, string>> {
  const errs: Partial<Record<keyof Contact, string>> = {};
  if (c.mobile_no.trim() && !normalizeIndianMobile(c.mobile_no)) errs.mobile_no = "Enter a valid 10-digit Indian mobile number.";
  if (c.pincode.trim() && !isValidPincode(c.pincode)) errs.pincode = "Enter a valid 6-digit pincode.";
  return errs;
}

/** The values to send: trimmed, with the mobile as +91XXXXXXXXXX. */
export const cleanContact = (c: Contact): Contact => ({
  mobile_no: normalizeIndianMobile(c.mobile_no) ?? "",
  address: c.address.trim(),
  city: c.city.trim(),
  state: c.state,
  pincode: c.pincode.trim(),
});
