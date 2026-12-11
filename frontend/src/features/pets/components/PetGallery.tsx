import { useState } from "react";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Sheet } from "@/components/Sheet";
import { Button, FileButton } from "@/components/ui";
import {
  galleryUpload,
  MAX_PHOTOS,
  PHOTO_TYPES,
  usePetActions,
  usePetPhotos,
  usePhotoActions,
  useSetProfilePhoto,
  type Pet,
} from "@/features/pets/api";
import { cx } from "@/lib/cx";
import { useUpload } from "@/lib/frappe";

const PREVIEW = 3;

/** Photos section: a few thumbnails plus "Manage", where photos are added, chosen as the profile photo or deleted. */
export function PetGallery({ pet, open, onOpenChange }: { pet: Pet; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { data: photos } = usePetPhotos(pet.name);
  const list = photos ?? [];
  const full = list.length >= MAX_PHOTOS;
  const upload = useUpload();
  const setProfile = useSetProfilePhoto();
  const { remove, error: removeError } = usePhotoActions();
  const { update, error: updateError } = usePetActions();
  const [busy, setBusy] = useState<string | null>(null);
  const run = (key: string, work: () => Promise<unknown>) => {
    setBusy(key);
    work()
      .catch(() => undefined)
      .finally(() => setBusy(null));
  };
  // The first photo becomes the profile photo.
  const add = (file: File) =>
    run("add", async () => {
      const saved = await upload.upload(file, galleryUpload(pet.name));
      if (!pet.photo) await setProfile.call({ pet: pet.name, file: saved.name });
    });
  const isProfile = (url: string) => url === pet.photo;

  return (
    <section aria-labelledby="photos">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="photos" className="text-lg font-semibold">
          Photos
        </h2>
        <button type="button" onClick={() => onOpenChange(true)} className="text-sm font-semibold text-brand-text">
          {list.length ? "Manage" : "Add photos"}
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {list.slice(0, PREVIEW).map((p) => (
          <button
            key={p.name}
            type="button"
            onClick={() => onOpenChange(true)}
            className={cx("relative aspect-square overflow-hidden rounded-xl bg-sunken", isProfile(p.file_url) && "ring-2 ring-brand")}
          >
            <img src={p.file_url} alt={isProfile(p.file_url) ? `Photo of ${pet.pet_name} (profile photo)` : `Photo of ${pet.pet_name}`} className="h-full w-full object-cover" />
          </button>
        ))}
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          className="grid aspect-square place-items-center rounded-xl border-[1.5px] border-dashed border-line-strong bg-card text-sm font-semibold text-brand-text"
        >
          {list.length > PREVIEW ? `+${list.length - PREVIEW} more` : "+ Add"}
        </button>
      </div>

      <Sheet open={open} onClose={() => onOpenChange(false)} title={`${pet.pet_name}'s photos`}>
        <p className="text-sm text-ink-muted">
          Up to {MAX_PHOTOS} photos. The profile photo shows on {pet.pet_name}&apos;s card and passport; the others stay private to you.
        </p>
        <ul className="mt-4 grid grid-cols-2 gap-3">
          {list.map((p) => (
            <li key={p.name} className="overflow-hidden rounded-xl border border-line">
              <img src={p.file_url} alt={`Photo of ${pet.pet_name}`} className="aspect-[4/3] w-full object-cover" />
              <div className="flex items-center justify-between gap-1 p-2">
                {isProfile(p.file_url) ? (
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
                    run(p.name, async () => {
                      if (isProfile(p.file_url)) await update(pet.name, { photo: null });
                      await remove(p.name);
                    })
                  }
                  className="grid h-9 w-9 place-items-center rounded-full text-ink-muted hover:bg-sunken disabled:opacity-60"
                >
                  <Icon name="trash" className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
        <ErrorAlert error={upload.error || setProfile.error || removeError || updateError} />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {full ? (
            <p className="text-sm text-ink-muted">You have {MAX_PHOTOS} photos. Delete one to add another.</p>
          ) : (
            <FileButton primary icon="image" label="Add photo" accept={PHOTO_TYPES} onFile={add} />
          )}
          <Button variant="secondary" className="ml-auto" loading={busy === "add" || upload.loading} onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </div>
      </Sheet>
    </section>
  );
}
