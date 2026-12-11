import type { HealthRecord } from "@/features/pets/api";

export const CONDITION = "Allergy / Condition";

/** A record's headline: the weight for weigh-ins, otherwise its title. */
export const recordTitle = (r: Pick<HealthRecord, "record_type" | "title" | "weight_kg">) =>
  r.record_type === "Weight" ? `${r.weight_kg} kg` : r.title;
