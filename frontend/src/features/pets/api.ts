// Pets: Frappe REST for Pet, Pet Health Record, Pet Reminder and Breed. See docs/08_API_DOCUMENTATION.md.
import { useDoc, useDocActions, useDocList, useGetMethod, usePostMethod } from "@/lib/frappe";

export const SPECIES = ["Dog", "Cat", "Bird", "Rabbit", "Fish", "Other"] as const;
export const SEXES = ["Unknown", "Male", "Female"] as const;
export const RECORD_TYPES = [
  "Vaccination",
  "Deworming",
  "Vet Visit",
  "Medication",
  "Weight",
  "Allergy / Condition",
  "Other",
] as const;
export type RecordType = (typeof RECORD_TYPES)[number];
export type Species = (typeof SPECIES)[number];

export type Pet = {
  name: string;
  pet_name: string;
  species: Species;
  breed: string | null;
  sex: (typeof SEXES)[number];
  date_of_birth: string | null;
  microchip_id: string | null;
  photo: string | null;
  completeness: number;
  missing_details: string | null;
  latest_weight_kg: number;
  /** Stored on the pet, so the profile needs no extra query. */
  record_count?: number;
  latest_weight_on: string | null;
};

export type HealthRecord = {
  name: string;
  pet: string;
  record_type: RecordType;
  title: string;
  record_date: string;
  weight_kg: number | null;
  clinic_or_vet: string | null;
  next_due_date: string | null;
  remind_on_due: 0 | 1;
  attachment: string | null;
  condition_status: ConditionStatus | null;
};

export const CONDITION_STATUSES = ["Ongoing", "Resolved"] as const;
export type ConditionStatus = (typeof CONDITION_STATUSES)[number];

export type ReminderStatus = "Upcoming" | "Snoozed" | "Done";
export type Reminder = {
  name: string;
  pet: string;
  title: string;
  due_date: string;
  status: ReminderStatus;
  completed_on: string | null;
  health_record: string | null;
  record_type: RecordType | null;
};

export type Breed = { name: string; species: Species };

const PET_FIELDS: (keyof Pet)[] = [
  "name",
  "pet_name",
  "species",
  "breed",
  "sex",
  "date_of_birth",
  "photo",
  "completeness",
];
const ALL = 500;

export const usePets = () =>
  useDocList<Pet>("Pet", {
    fields: PET_FIELDS,
    orderBy: { field: "creation", order: "asc" },
    limit: ALL,
  });
export const usePet = (name?: string) => useDoc<Pet>("Pet", name);
export const usePetActions = () => useDocActions<Pet>("Pet");

/** A pet's records, newest first: all of them, or the latest `limit`. */
export const useRecords = (pet: string, recordType?: RecordType, limit = ALL) =>
  useDocList<HealthRecord>("Pet Health Record", {
    fields: ["name", "record_type", "title", "record_date", "weight_kg", "clinic_or_vet", "next_due_date", "attachment", "condition_status"],
    filters: [["pet", "=", pet], ...(recordType ? [["record_type", "=", recordType] as ["record_type", "=", string]] : [])],
    orderBy: { field: "record_date", order: "desc" },
    limit,
  });
export const useRecordActions = () => useDocActions<HealthRecord>("Pet Health Record");

// The record type comes from the linked health record (Frappe's "link.field as alias"), for the reminder's icon.
const REMINDER_FIELDS = [
  "name",
  "pet",
  "title",
  "due_date",
  "status",
  "completed_on",
  "health_record",
  "health_record.record_type as record_type",
] as unknown as (keyof Reminder)[];

export const useReminders = (status: ReminderStatus) =>
  useDocList<Reminder>("Pet Reminder", {
    fields: REMINDER_FIELDS,
    filters: [["status", "=", status]],
    orderBy: { field: "due_date", order: status === "Done" ? "desc" : "asc" },
    limit: ALL,
  });
export const useReminderActions = () => useDocActions<Reminder>("Pet Reminder");

/** Reminders still to do, soonest first; for one pet, or for all pets. */
export const useOpenReminders = (pet?: string, limit = ALL) =>
  useDocList<Reminder>("Pet Reminder", {
    fields: REMINDER_FIELDS,
    filters: [["status", "!=", "Done"], ...(pet ? [["pet", "=", pet] as ["pet", "=", string]] : [])],
    orderBy: { field: "due_date", order: "asc" },
    limit,
  });

export const useBreeds = (species?: string) =>
  useDocList<Breed>(
    "Breed",
    { fields: ["name", "species"], filters: species ? [["species", "=", species]] : [], orderBy: { field: "name", order: "asc" }, limit: ALL },
  );

export const PHOTO_TYPES = "image/jpeg,image/png,image/webp";

export const MAX_PHOTOS = 10;
export type PetPhotoFile = { name: string; file_url: string };

/** The pet's photos (Files attached to the Pet), newest first. */
export const usePetPhotos = (pet: string) =>
  useDocList<PetPhotoFile>("File", {
    fields: ["name", "file_url"],
    filters: [
      ["attached_to_doctype", "=", "Pet"],
      ["attached_to_name", "=", pet],
    ],
    orderBy: { field: "creation", order: "desc" },
    limit: MAX_PHOTOS,
  });
export const usePhotoActions = () => useDocActions<PetPhotoFile>("File");
/** Gallery photos stay private until one is made the profile photo. */
export const galleryUpload = (docname: string) => ({ doctype: "Pet", docname, isPrivate: true });
export const useSetProfilePhoto = () => usePostMethod<{ photo: string }>("pyaarepets.api.pets.set_profile_photo");

/** Public so a passport link can show it; everything else about the pet stays private. */
export const photoUpload = (docname: string) => ({ doctype: "Pet", docname, fieldname: "photo", isPrivate: false });

/** What deleting a pet removes (pyaarepets.api.pets.get_delete_summary). */
export type DeleteSummary = { records: number; reminders: number; passport_links: number; files: number; enquiries: number };
export const useDeleteSummary = (pet: string, enabled: boolean) =>
  useGetMethod<DeleteSummary>("pyaarepets.api.pets.get_delete_summary", { pet }, enabled);
