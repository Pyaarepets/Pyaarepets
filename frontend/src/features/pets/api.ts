// Pets: Frappe REST for Pet, Pet Health Record, Pet Reminder and Breed. See docs/08_API_DOCUMENTATION.md.
import { useDoc, useDocActions, useDocList, useGetMethod } from "@/lib/frappe";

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
  status: "Active" | "Archived";
  completeness: number;
  missing_details: string | null;
  latest_weight_kg: number;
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
};

export type ReminderStatus = "Upcoming" | "Snoozed" | "Done";
export type Reminder = {
  name: string;
  pet: string;
  title: string;
  due_date: string;
  status: ReminderStatus;
  completed_on: string | null;
  health_record: string | null;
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
  "status",
  "completeness",
];
const ALL = 500;

export const usePets = (includeArchived = false) =>
  useDocList<Pet>("Pet", {
    fields: PET_FIELDS,
    filters: includeArchived ? [] : [["status", "=", "Active"]],
    orderBy: { field: "creation", order: "asc" },
    limit: ALL,
  });
export const usePet = (name?: string) => useDoc<Pet>("Pet", name);
export const usePetActions = () => useDocActions<Pet>("Pet");

export const useRecords = (pet: string, recordType?: RecordType) =>
  useDocList<HealthRecord>("Pet Health Record", {
    fields: ["name", "record_type", "title", "record_date", "weight_kg", "clinic_or_vet", "next_due_date", "attachment"],
    filters: [["pet", "=", pet], ...(recordType ? [["record_type", "=", recordType] as ["record_type", "=", string]] : [])],
    orderBy: { field: "record_date", order: "desc" },
    limit: ALL,
  });
export const useRecordActions = () => useDocActions<HealthRecord>("Pet Health Record");

export const useReminders = (status: ReminderStatus) =>
  useDocList<Reminder>("Pet Reminder", {
    fields: ["name", "pet", "title", "due_date", "status", "completed_on", "health_record"],
    filters: [["status", "=", status]],
    orderBy: { field: "due_date", order: status === "Done" ? "desc" : "asc" },
    limit: ALL,
  });
export const useReminderActions = () => useDocActions<Reminder>("Pet Reminder");

export const useBreeds = (species?: string) =>
  useDocList<Breed>(
    "Breed",
    { fields: ["name", "species"], filters: species ? [["species", "=", species]] : [], orderBy: { field: "name", order: "asc" }, limit: ALL },
  );

export const PHOTO_TYPES = "image/jpeg,image/png,image/webp";

/** Public so a passport link can show it; everything else about the pet stays private. */
export const photoUpload = (docname: string) => ({ doctype: "Pet", docname, fieldname: "photo", isPrivate: false });

/** What deleting a pet removes (pyaarepets.api.pets.get_delete_summary). */
export type DeleteSummary = { records: number; reminders: number; passport_links: number; files: number; enquiries: number };
export const useDeleteSummary = (pet: string, enabled: boolean) =>
  useGetMethod<DeleteSummary>("pyaarepets.api.pets.get_delete_summary", { pet }, enabled);
