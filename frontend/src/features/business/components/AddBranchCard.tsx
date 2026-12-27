import { useState, type FormEvent } from "react";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Button, Card, SelectField, TextAreaField, TextField } from "@/components/ui";
import { chooseBranch } from "@/features/business/useBranch";
import { usePostMethod } from "@/lib/frappe";
import { INDIAN_STATES } from "@/lib/states";
import { isValidPincode, normalizeIndianMobile } from "@/lib/validation";

const EMPTY = { area: "", address: "", city: "", state: "Gujarat", pincode: "", phone: "" };

export function AddBranchCard() {
  const create = usePostMethod<string>("pyaarepets.api.provider.create_branch");
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(EMPTY);
  const [problem, setProblem] = useState("");
  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [key]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const phone = normalizeIndianMobile(v.phone);
    const bad = !v.area.trim() || !v.city.trim() || !phone || !isValidPincode(v.pincode);
    setProblem(bad ? "Add the area, city, a valid phone number and a 6-digit pincode." : "");
    if (bad) return;
    try {
      const name = await create.call({ ...v, phone });
      // Reload so the new branch appears everywhere, already selected.
      chooseBranch(name as string);
      window.location.reload();
    } catch {
      // shown by ErrorAlert
    }
  }

  return (
    <Card>
      <h2 className="text-lg font-semibold">Branches</h2>
      <p className="mb-3 text-sm text-ink-muted">A new branch starts with your main business's details, rate card, hours and photos. You can change them afterwards.</p>
      {!open ? (
        <Button variant="secondary" onClick={() => setOpen(true)}>
          Add a branch
        </Button>
      ) : (
        <form noValidate onSubmit={submit} className="space-y-4">
          <TextField label="Branch area" value={v.area} onChange={set("area")} />
          <TextAreaField label="Branch address" rows={2} value={v.address} onChange={set("address")} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Branch city" value={v.city} onChange={set("city")} />
            <TextField label="Branch pincode" inputMode="numeric" maxLength={6} value={v.pincode} onChange={set("pincode")} />
            <SelectField label="Branch state" value={v.state} onChange={set("state")} options={INDIAN_STATES} />
            <TextField label="Branch phone" type="tel" value={v.phone} onChange={set("phone")} />
          </div>
          {problem && <p role="alert" className="text-sm text-danger">{problem}</p>}
          <ErrorAlert error={create.error} />
          <Button type="submit" loading={create.loading}>
            Create branch
          </Button>
        </form>
      )}
    </Card>
  );
}
