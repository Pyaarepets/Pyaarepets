import { SelectField } from "@/components/ui";
import { chooseBranch, useBranch } from "@/features/business/useBranch";

/** Shown only when the owner has branches, so it is always clear which one is open. */
export function BranchSwitcher() {
  const { branches, id } = useBranch();
  if (branches.length < 2) return null;
  return (
    <SelectField
      label="You are managing"
      value={id ?? ""}
      onChange={(e) => chooseBranch(e.target.value)}
      options={branches.map((b) => ({ value: b.name, label: `${b.business_name} · ${b.area}${b.is_branch ? "" : " (Main)"} · ${b.status}` }))}
    />
  );
}
