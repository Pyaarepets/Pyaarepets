import type { Pet } from "@/features/pets/api";
import { formatAge } from "@/lib/format";

/** "Golden Retriever · Male · 3 yrs" */
export function petSummary(pet: Pet) {
  return [pet.breed || pet.species, pet.sex !== "Unknown" && pet.sex, formatAge(pet.date_of_birth)]
    .filter(Boolean)
    .join(" · ");
}
