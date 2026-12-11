import { useState } from "react";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Sheet } from "@/components/Sheet";
import { Alert, Button, FileButton, Spinner } from "@/components/ui";
import {
  galleryUpload,
  MAX_PHOTOS,
  PHOTO_TYPES,
  usePetPhotos,
  usePhotoActions,
  useSetProfilePhoto,
  type Pet,
} from "@/features/pets/api";
import { cx } from "@/lib/cx";
import { useUpload } from "@/lib/frappe";

const TILE = "relative aspect-square overflow-hidden rounded-xl";

/** Photos section: every photo as a tile plus "Add photos" (several at once); the sheet sets the profile photo or deletes. */
export function PetGallery({ pet, open, onOpenChange }: { pet: Pet; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { data: photos } = usePetPhotos(pet.name);
  const list = photos ?? [];
  const left = MAX_PHOTOS - list.length;
  const upload = useUpload();
  const setProfile = useSetProfilePhoto();
  const { remove, error: removeError } = usePhotoActions();
  const [busy, setBusy] = useState<string | null>(null);
  const [skipped, setSkipped] = useState(0);
  const run = (key: string, work: () => Promise<unknown>) => {
    setBusy(key);
    work()
      .catch(() => undefined)
      .finally(() => setBusy(null));
  };
  // One at a time, up to the limit; the first photo becomes the profile photo.
  const add = (files: File[]) =>
    run("add", async () => {
      setSkipped(Math.max(0, files.length - left));
      let profile = pet.photo;
      for (const file of files.slice(0, left)) {
        const saved = await upload.upload(file, galleryUpload(pet.name));
        if (!profile) profile = (await setProfile.call({ pet: pet.name, file: saved.name })).photo;
      }
    });
  // Identical uploads share one file URL, so only the first match is the profile photo.
  const profileName = list.find((p) => p.file_url === pet.photo)?.name;
  const adding = busy === "add";
  const addTile = (
    <FileButton
      label="Add photos"
      accept={PHOTO_TYPES}
      onFiles={add}
      className={cx(
        TILE,
        "grid cursor-pointer place-items-center border-[1.5px] border-dashed border-line-strong bg-card text-center text-sm font-semibold text-brand-text hover:border-brand",
      )}
    >
      <span className="flex flex-col items-center gap-1">
        {adding ? <Spinner /> : <Icon name="plus" className="h-5 w-5" />}
        {adding ? "Adding…" : "Add photos"}
      </span>
    </FileButton>
  );
  const notes = (
    <>
      {skipped > 0 && (
        <Alert tone="info">
          A pet can have up to {MAX_PHOTOS} photos, so {skipped} {skipped === 1 ? "photo wasn't" : "photos weren't"} added. Delete
          one to add another.
        </Alert>
      )}
      <ErrorAlert error={upload.error || setProfile.error || removeError} />
    </>
  );

  return (
    <section id="photo-section" aria-labelledby="photos" className="scroll-mt-6">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="photos" className="text-lg font-semibold">
          Photos <span className="text-sm font-normal text-ink-muted">{list.length} of {MAX_PHOTOS}</span>
        </h2>
        {list.length > 0 && (
          <button type="button" onClick={() => onOpenChange(true)} className="text-sm font-semibold text-brand-text">
            Manage
          </button>
        )}
      </div>
      {!list.length && (
        <p className="mb-3 text-sm text-ink-muted">
          Add up to {MAX_PHOTOS} photos of {pet.pet_name}. The first one becomes the profile photo; you can change it any time.
        </p>
      )}
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
        {list.map((p) => (
          <button
            key={p.name}
            type="button"
            onClick={() => onOpenChange(true)}
            className={cx(TILE, "bg-sunken", p.name === profileName && "ring-2 ring-brand ring-offset-2 ring-offset-page")}
          >
            <img
              src={p.file_url}
              alt={p.name === profileName ? `Photo of ${pet.pet_name} (profile photo)` : `Photo of ${pet.pet_name}`}
              className="h-full w-full object-cover"
            />
            {p.name === profileName && (
              <span className="absolute bottom-1 left-1 rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-bold text-brand-on">
                Profile
              </span>
            )}
          </button>
        ))}
        {left > 0 && addTile}
      </div>
      {!open && <div className="mt-3 space-y-2">{notes}</div>}

      <Sheet open={open} onClose={() => onOpenChange(false)} title={`${pet.pet_name}'s photos`}>
        <p className="text-sm text-ink-muted">
          The profile photo shows on {pet.pet_name}&apos;s card and passport; the others stay private to you.
        </p>
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {list.map((p) => (
            <li key={p.name} className="overflow-hidden rounded-xl border border-line">
              <img src={p.file_url} alt={`Photo of ${pet.pet_name}`} className="aspect-[4/3] w-full object-cover" />
              <div className="flex items-center justify-between gap-1 p-2">
                {p.name === profileName ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-text">
                    <Icon name="star" className="h-3.5 w-3.5" /> Profile photo
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => run(p.name, () => setProfile.call({ pet: pet.name, file: p.name }))}
                    className="text-xs font-bold text-brand-text disabled:opacity-60"
                  >
                    Set as profile
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Delete photo"
                  disabled={!!busy}
                  onClick={() =>
                    // The server picks the next profile photo if this one was it.
                    run(p.name, () => remove(p.name))
                  }
                  className="grid h-9 w-9 place-items-center rounded-full text-ink-muted hover:bg-sunken disabled:opacity-60"
                >
                  <Icon name="trash" className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-4 space-y-2">{notes}</div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {left > 0 ? (
            <FileButton primary icon="image" label="Add photos" accept={PHOTO_TYPES} onFiles={add} />
          ) : (
            <p className="text-sm text-ink-muted">You have {MAX_PHOTOS} photos. Delete one to add another.</p>
          )}
          <Button variant="secondary" className="ml-auto" loading={adding} onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </div>
      </Sheet>
    </section>
  );
}
