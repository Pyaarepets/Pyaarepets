import { Link } from "react-router-dom";
import type { Pet } from "@/features/pets/api";
import { petSummary } from "@/features/pets/summary";
import { PetAvatar } from "./PetAvatar";

export function PetCard({ pet }: { pet: Pet }) {
  return (
    <Link
      to={`/pets/${pet.name}`}
      className="flex min-w-0 items-center gap-4 rounded-lg border border-line bg-card p-4 shadow-card transition hover:border-brand"
    >
      <PetAvatar name={pet.pet_name} photo={pet.photo} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-lg font-semibold">{pet.pet_name}</span>
        <span className="block truncate text-sm text-ink-muted">{petSummary(pet)}</span>
      </span>
      <span className="text-right text-xs font-semibold text-brand-text">
        {pet.completeness}%<span className="block font-normal text-ink-muted">records complete</span>
      </span>
    </Link>
  );
}
