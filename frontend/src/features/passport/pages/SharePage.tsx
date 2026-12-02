import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Button, Card, Note, Switch } from "@/components/ui";
import { usePet } from "@/features/pets/api";
import {
  EXPIRY_CHOICES,
  SHARE_FIELDS,
  useCreatePassportLink,
  type Expiry,
  type ShareChoices,
} from "@/features/passport/api";
import { cx } from "@/lib/cx";
import { usePageTitle } from "@/lib/usePageTitle";

const DEFAULTS: ShareChoices = {
  share_photo: true,
  share_age: true,
  share_vaccinations: true,
  share_deworming: false,
  share_allergies: false,
  share_microchip: false,
  share_phone: false,
};

/** PP-09 Passport sharing: choose exactly what visitors see and when the link expires. */
export default function SharePage() {
  usePageTitle("Passport sharing");
  const { pet: id = "" } = useParams();
  const navigate = useNavigate();
  const { data: pet } = usePet(id);
  const create = useCreatePassportLink();
  const [choices, setChoices] = useState<ShareChoices>(DEFAULTS);
  const [expiry, setExpiry] = useState<Expiry>("7d");
  const shown = SHARE_FIELDS.filter((f) => choices[f.field]);

  async function createLink() {
    try {
      await create.call({ pet: id, expiry, ...choices });
      navigate(`/pets/${id}/passport`);
    } catch {
      // shown by ErrorAlert
    }
  }

  return (
    <>
      <TopBar title="Passport sharing" subtitle={pet ? `${pet.pet_name} · choose exactly what people see` : undefined} back={`/pets/${id}/passport`} />
      <PageBody>
        <Card>
          <p className="text-sm text-ink-muted">Name, species and breed are always shown.</p>
          <div className="divide-y divide-line">
            {SHARE_FIELDS.map((f) => (
              <Switch
                key={f.field}
                label={f.label}
                description={"sensitive" in f ? "Hidden by default" : undefined}
                checked={choices[f.field]}
                onChange={(v) => setChoices((c) => ({ ...c, [f.field]: v }))}
              />
            ))}
          </div>
        </Card>
        <Card>
          <h2 className="font-semibold" id="expiry">
            Link expires after
          </h2>
          <div role="radiogroup" aria-labelledby="expiry" className="mt-3 flex flex-wrap gap-2">
            {EXPIRY_CHOICES.map((c) => (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={expiry === c.value}
                onClick={() => setExpiry(c.value)}
                className={cx(
                  "rounded-full border px-4 py-1.5 text-sm font-semibold",
                  expiry === c.value ? "border-brand bg-brand-tint text-brand-text" : "border-line text-ink-muted",
                )}
              >
                {c.label}
              </button>
            ))}
          </div>
          {expiry === "never" && <p className="mt-3 text-sm text-warning">Links without expiry stay active until you turn them off.</p>}
        </Card>
        <Card>
          <h2 className="font-semibold">What viewers will see</h2>
          <p className="mt-1 text-sm text-ink-muted">
            {pet?.pet_name} · {pet?.species}
            {pet?.breed ? ` · ${pet.breed}` : ""}
            {shown.length ? ` · ${shown.map((f) => f.label.toLowerCase()).join(", ")}` : ""}
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-muted">
            <Icon name="lock" className="h-4 w-4" /> Everything else stays private
          </p>
        </Card>
        <Note icon="info">Creating a new link turns off any older link for {pet?.pet_name ?? "this pet"}.</Note>
        <ErrorAlert error={create.error} />
        <Button full loading={create.loading} onClick={createLink}>
          <Icon name="link" className="h-4 w-4" /> Create share link
        </Button>
      </PageBody>
    </>
  );
}
