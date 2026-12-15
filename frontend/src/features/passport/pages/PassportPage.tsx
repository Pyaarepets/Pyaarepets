import { useState } from "react";
import { useParams } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Alert, Button, Card, Loading } from "@/components/ui";
import { usePet } from "@/features/pets/api";
import { SHARE_FIELDS, usePassport, useRevokePassportLink } from "@/features/passport/api";
import { ShareForm } from "@/features/passport/components/ShareForm";
import { formatDate } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

/**
 * Digital passport, in one place: with no link, choose what to share (with a preview) and create one; with a
 * live link, its QR code, views, changing what's shared, and turning it off.
 */
export default function PassportPage() {
  usePageTitle("Passport");
  const { pet: id = "" } = useParams();
  const { data: pet } = usePet(id);
  const { data: link, error, isLoading } = usePassport(id);
  const revoke = useRevokePassportLink();
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [revoked, setRevoked] = useState(false);
  const [changing, setChanging] = useState(false);

  return (
    <>
      <TopBar title="Passport" subtitle={pet ? `${pet.pet_name}${link ? " · link active" : ""}` : undefined} back={`/pets/${id}`} />
      <PageBody>
        <ErrorAlert error={error || revoke.error} />
        {revoked && (
          <Alert tone="info">
            Link turned off. Anyone who scans the old QR code now sees "This passport link isn't available". No pet
            details are shown.
          </Alert>
        )}
        {isLoading && <Loading />}
        {!isLoading && !error && !link && (
          <>
            <p className="text-sm text-ink-muted">
              Share {pet?.pet_name ?? "your pet"}'s passport with a vet, groomer or sitter: choose what they see, then
              create a link and QR code.
            </p>
            <ShareForm petId={id} pet={pet} />
          </>
        )}
        {link && changing && <ShareForm petId={id} pet={pet} onCancel={() => setChanging(false)} />}
        {link && !changing && (
          <>
            <Card className="text-center">
              <img
                src={`data:image/svg+xml;utf8,${encodeURIComponent(link.qr_svg)}`}
                alt={`QR code for ${pet?.pet_name ?? "this pet"}'s passport`}
                className="mx-auto h-56 w-56 rounded-md bg-white p-2"
              />
              <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
                <div>
                  <dt className="text-ink-muted">Shared</dt>
                  <dd className="font-semibold">{SHARE_FIELDS.filter((f) => link[f.field]).length + 3} items</dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Expires</dt>
                  <dd className="font-semibold">{link.expires_on ? formatDate(link.expires_on) : "No expiry"}</dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Views</dt>
                  <dd className="font-semibold">{link.view_count}</dd>
                </div>
              </dl>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <Button
                  variant="secondary"
                  onClick={async () => {
                    await navigator.clipboard?.writeText(link.url);
                    setCopied(true);
                  }}
                >
                  <Icon name="link" className="h-4 w-4" /> {copied ? "Copied" : "Copy link"}
                </Button>
                <Button variant="secondary" onClick={() => setChanging(true)}>
                  <Icon name="edit" className="h-4 w-4" /> Change what's shared
                </Button>
                <a href={link.url} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center rounded-xl px-5 font-semibold text-brand-text hover:bg-brand-tint">
                  See what visitors see
                </a>
              </div>
            </Card>
            <Card>
              <h2 className="font-semibold">Danger zone</h2>
              <p className="mt-1 text-sm text-ink-muted">Turning off the link stops it working everywhere, including printed QR codes.</p>
              <div className="mt-3 flex flex-wrap gap-3">
                {confirm ? (
                  <Button
                    variant="danger"
                    loading={revoke.loading}
                    onClick={async () => {
                      try {
                        await revoke.call({ pet: id });
                        setRevoked(true);
                        setConfirm(false);
                      } catch {
                        // shown above
                      }
                    }}
                  >
                    Yes, turn off link
                  </Button>
                ) : (
                  <Button variant="danger" onClick={() => setConfirm(true)}>
                    Turn off link
                  </Button>
                )}
              </div>
            </Card>
          </>
        )}
      </PageBody>
    </>
  );
}
