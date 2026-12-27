import { useState } from "react";
import { useFrappeFileUpload } from "frappe-react-sdk";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Button, Card, FileButton } from "@/components/ui";
import { useBusinessActions, type Business } from "@/features/business/api";
import { shrinkPhoto } from "@/lib/image";

const MAX_PHOTOS = 10;

export function GalleryCard({ business }: { business: Business }) {
  const { upload } = useFrappeFileUpload();
  const { update, error } = useBusinessActions();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<Error | null>(null);
  const photos = business.gallery ?? [];
  const free = MAX_PHOTOS - photos.length;

  async function add(files: File[]) {
    setBusy(true);
    setFailed(null);
    try {
      const added: { image: string }[] = [];
      for (const file of files.slice(0, free)) {
        const { file_url } = await upload(await shrinkPhoto(file), { doctype: "Service Provider", docname: business.name, isPrivate: false });
        added.push({ image: file_url });
      }
      await update(business.name, { gallery: [...photos, ...added] });
    } catch (e) {
      setFailed(e as Error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <h2 className="text-lg font-semibold">Photo gallery</h2>
      <p className="mb-3 text-sm text-ink-muted">{`${photos.length} of ${MAX_PHOTOS} photos. Parents see these on your listing.`}</p>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {photos.map((photo, i) => (
          <li key={photo.image} className="space-y-1">
            <img src={photo.image} alt={`Business photo ${i + 1}`} className="aspect-square w-full rounded-lg object-cover" />
            <Button variant="ghost" className="w-full" aria-label={`Remove photo ${i + 1}`} onClick={() => void update(business.name, { gallery: photos.filter((_, j) => j !== i) }).catch(() => undefined)}>
              Remove
            </Button>
          </li>
        ))}
      </ul>
      {busy && <p role="status" className="my-2 text-sm">Uploading…</p>}
      <ErrorAlert error={failed ?? error} />
      {free > 0 && !busy && <FileButton label="Add photos" accept="image/jpeg,image/png,image/webp" onFiles={(files) => void add(files)} />}
    </Card>
  );
}
