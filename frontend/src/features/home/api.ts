// Home dashboard and landing page APIs.
import type { Pet, Reminder } from "@/features/pets/api";
import { useGetMethod } from "@/lib/frappe";

export type Home = {
  first_name: string;
  city: string | null;
  pets: Pet[];
  due_reminders: Reminder[];
  enquiry_update: {
    name: string;
    provider_name: string;
    service: string | null;
    pet_name: string;
    appointment_on: string | null;
  } | null;
  unread_notifications: number;
};

const HOME_METHOD = "pyaarepets.api.pets.get_home";
export const useHome = () => useGetMethod<Home>(HOME_METHOD);

/** What visitors may know about businesses: how many there are, never who they are. */
export type BusinessCounts = { total: number; categories: { name: string; count: number }[] };
export const useBusinessCounts = (enabled: boolean) =>
  useGetMethod<BusinessCounts>("pyaarepets.api.care.count_providers", undefined, enabled);
