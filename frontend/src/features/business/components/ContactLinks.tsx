import { Switch, TextField } from "@/components/ui";

type Field = (name: string) => { value: string | number; error?: string; onChange: (e: { target: { value: string } }) => void };

/** WhatsApp, website and social links of a business. */
export function ContactLinks({ sameAsPhone, onSameAsPhone, field: text }: { sameAsPhone: boolean; onSameAsPhone: (on: boolean) => void; field: Field }) {
  return (
    <>
      <Switch label="WhatsApp number is the same as phone" checked={sameAsPhone} onChange={onSameAsPhone} />
      {!sameAsPhone && <TextField label="WhatsApp number (optional)" type="tel" {...text("whatsapp")} />}
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField label="Website (optional)" type="url" placeholder="https://" {...text("website")} />
        <TextField label="Instagram (optional)" type="url" placeholder="https://" {...text("instagram")} />
        <TextField label="Facebook (optional)" type="url" placeholder="https://" {...text("facebook")} />
      </div>
    </>
  );
}
