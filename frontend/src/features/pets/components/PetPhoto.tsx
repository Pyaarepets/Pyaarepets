import { ErrorAlert } from "@/components/ErrorAlert";
import { Button, FileButton } from "@/components/ui";
import { PHOTO_TYPES, photoUpload, usePetActions, type Pet } from "@/features/pets/api";
import { PetAvatar } from "@/features/pets/components/PetAvatar";
import { useUpload } from "@/lib/frappe";

/** The pet's photo; tapping it offers "Upload new photo" and "Remove photo". */
export function PetPhoto({ pet, open, onOpenChange }: { pet: Pet; open: boolean; onOpenChange: (open: boolean) => void }) {
  const upload = useUpload();
  const { update, loading, error } = usePetActions();
  const done = (work: Promise<unknown>) => work.then(() => onOpenChange(false), () => undefined);

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-label={`Photo of ${pet.pet_name}`}
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
        className="rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
      >
        <PetAvatar name={pet.pet_name} photo={pet.photo} size="lg" />
      </button>
      {open && (
        <div role="menu" className="absolute left-0 top-full z-10 mt-2 w-52 space-y-2 rounded-xl border border-line bg-card p-3 shadow-lg">
          <FileButton
            label={pet.photo ? "Upload new photo" : "Upload photo"}
            accept={PHOTO_TYPES}
            onFile={(file) => done(upload.upload(file, photoUpload(pet.name)))}
          />
          {pet.photo && (
            <Button variant="ghost" className="h-10 w-full justify-start px-4 text-sm text-danger" loading={loading} onClick={() => done(update(pet.name, { photo: null }))}>
              Remove photo
            </Button>
          )}
          <ErrorAlert error={upload.error || error} />
        </div>
      )}
    </div>
  );
}
