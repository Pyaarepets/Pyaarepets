// Passport API (pyaarepets.api.passport). See docs/08_API_DOCUMENTATION.md.
import { useGetMethod, usePostMethod } from "@/lib/frappe";

export const SHARE_FIELDS = [
  { field: "share_photo", label: "Photo" },
  { field: "share_age", label: "Age" },
  { field: "share_vaccinations", label: "Vaccinations" },
  { field: "share_deworming", label: "Deworming" },
  { field: "share_allergies", label: "Allergies & conditions" },
  { field: "share_microchip", label: "Microchip ID", sensitive: true },
  { field: "share_phone", label: "Your phone number", sensitive: true },
] as const;
export type ShareField = (typeof SHARE_FIELDS)[number]["field"];
export type ShareChoices = Record<ShareField, boolean>;

export const EXPIRY_CHOICES = [
  { value: "24h", label: "24 h" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "never", label: "Never" },
] as const;
export type Expiry = (typeof EXPIRY_CHOICES)[number]["value"];

export type PassportLink = ShareChoices & {
  name: string;
  url: string;
  qr_svg: string;
  expires_on: string | null;
  view_count: number;
  last_viewed_on: string | null;
  created_on: string;
};

export type PublicRecord = {
  record_type: string;
  title: string;
  record_date: string;
  next_due_date: string | null;
  condition_status: string | null;
};
export type PublicPassport =
  | { available: false }
  | {
      available: true;
      pet_name: string;
      species: string;
      breed: string | null;
      sex: string;
      expires_on: string | null;
      photo: string | null;
      age_days: number | null;
      microchip_id?: string | null;
      owner_phone?: string | null;
      records: PublicRecord[];
    };

const M = "pyaarepets.api.passport.";
export const PASSPORT_METHODS = {
  get: `${M}get_passport`,
  create: `${M}create_passport_link`,
  revoke: `${M}revoke_passport_link`,
  publicView: `${M}get_public_passport`,
} as const;

export const usePassport = (pet?: string) => useGetMethod<PassportLink | null>(PASSPORT_METHODS.get, { pet }, !!pet);
export const usePublicPassport = (token?: string) =>
  useGetMethod<PublicPassport>(PASSPORT_METHODS.publicView, { token }, !!token);
export const useCreatePassportLink = () => usePostMethod<PassportLink>(PASSPORT_METHODS.create);
export const useRevokePassportLink = () => usePostMethod<{ ok: true }>(PASSPORT_METHODS.revoke);
