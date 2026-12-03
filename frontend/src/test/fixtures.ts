// Sample records shaped like the PyaarePets API responses, shared by feature tests.
import type { Pet, Reminder } from "@/features/pets/api";

export const PET: Pet = {
  name: "PET-2026-00001",
  pet_name: "Milo",
  species: "Dog",
  breed: "Golden Retriever",
  sex: "Male",
  date_of_birth: "2023-06-01",
  microchip_id: null,
  photo: null,
  status: "Active",
  completeness: 62,
  missing_details: "a photo, a microchip ID, a deworming record",
  latest_weight_kg: 29.6,
  latest_weight_on: "2026-11-02",
};

const inDays = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const REMINDER: Reminder = {
  name: "REM-2026-00001",
  pet: PET.name,
  title: "Rabies booster",
  due_date: inDays(6),
  status: "Upcoming",
  completed_on: null,
  health_record: null,
};

export const LISTING = {
  name: "SP-2026-00001",
  business_name: "Paws & Claws Grooming",
  category: "Grooming",
  area: "Adajan",
  areas_served: "Adajan, Pal",
  phone: "+919825000000",
  description: "Gentle grooming for nervous dogs.",
  photo: null,
  verified_scope: "Business registration and premises reviewed",
  verified_on: "2026-11-12",
  accepting_enquiries: 1 as const,
  price_from: 450,
  price_to: 900,
  services: [{ service: "Full groom", duration: "45–90 min", price_from: 450, price_to: 900 }],
  rates: [
    { service: "Full groom", breed: null, amount: 450 },
    { service: "Full groom", breed: "Golden Retriever", amount: 900 },
  ],
  hours: [{ day: "Monday", opens_at: "10:00:00", closes_at: "20:00:00", is_closed: 0 as const }],
};
