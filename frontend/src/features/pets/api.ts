// Pets API (pyaarepets.api.pets). See docs/08_API_DOCUMENTATION.md.
import { useGetMethod, usePostMethod } from "@/lib/frappe";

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

export type Pet = {
  name: string;
  pet_name: string;
  species: (typeof SPECIES)[number];
  breed: string | null;
  sex: (typeof SEXES)[number];
  date_of_birth: string | null;
  sterilised: 0 | 1;
  microchip_id: string | null;
  photo: string | null;
  status: "Active" | "Archived";
  completeness: number;
  missing: string[];
  weight_kg: number | null;
  weight_on: string | null;
};

export type PetInput = Partial<
  Pick<Pet, "pet_name" | "species" | "breed" | "sex" | "date_of_birth" | "sterilised" | "microchip_id">
>;

export type HealthRecord = {
  name: string;
  pet: string;
  record_type: RecordType;
  title: string;
  record_date: string;
  weight_kg: number | null;
  clinic_or_vet: string | null;
  next_due_date: string | null;
  notes: string | null;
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

export type PetDocument = {
  name: string;
  file_name: string;
  file_url: string;
  file_size: number;
  creation: string;
  attached_to_doctype: "Pet" | "Pet Health Record";
};

const M = "pyaarepets.api.pets.";
export const PETS_METHODS = {
  listPets: `${M}list_pets`,
  getPet: `${M}get_pet`,
  savePet: `${M}save_pet`,
  setPetStatus: `${M}set_pet_status`,
  deletePet: `${M}delete_pet`,
  listRecords: `${M}list_records`,
  addRecord: `${M}add_record`,
  deleteRecord: `${M}delete_record`,
  listDocuments: `${M}list_documents`,
  deleteDocument: `${M}delete_document`,
  listReminders: `${M}list_reminders`,
  saveReminder: `${M}save_reminder`,
  setReminderStatus: `${M}set_reminder_status`,
  deleteReminder: `${M}delete_reminder`,
} as const;

export const usePets = (includeArchived = false) =>
  useGetMethod<Pet[]>(PETS_METHODS.listPets, includeArchived ? { include_archived: 1 } : undefined);
export const usePet = (name?: string) => useGetMethod<Pet>(PETS_METHODS.getPet, { name }, !!name);
export const useRecords = (pet?: string, recordType?: RecordType) =>
  useGetMethod<HealthRecord[]>(PETS_METHODS.listRecords, { pet, record_type: recordType }, !!pet);
export const useDocuments = (pet?: string) => useGetMethod<PetDocument[]>(PETS_METHODS.listDocuments, { pet }, !!pet);
export const useReminders = (status: ReminderStatus) =>
  useGetMethod<Reminder[]>(PETS_METHODS.listReminders, { status });

export const useSavePet = () => usePostMethod<Pet>(PETS_METHODS.savePet);
export const useSetPetStatus = () => usePostMethod<Pet>(PETS_METHODS.setPetStatus);
export const useDeletePet = () => usePostMethod<{ ok: true }>(PETS_METHODS.deletePet);
export const useAddRecord = () => usePostMethod<HealthRecord>(PETS_METHODS.addRecord);
export const useDeleteDocument = () => usePostMethod<{ ok: true }>(PETS_METHODS.deleteDocument);
export const useSaveReminder = () => usePostMethod<Reminder>(PETS_METHODS.saveReminder);
export const useSetReminderStatus = () => usePostMethod<Reminder>(PETS_METHODS.setReminderStatus);
export const useDeleteReminder = () => usePostMethod<{ ok: true }>(PETS_METHODS.deleteReminder);
