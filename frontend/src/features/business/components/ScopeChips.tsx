import { ChipGroup } from "@/components/ui";
import { useBranch, type Scope } from "@/features/business/useBranch";

/** Says whether counts are for the open branch or all of them. `business` is what to ask the server for. */
export function useScope(scope: Scope) {
  const { branches, current } = useBranch();
  if (branches.length < 2) return { many: false, business: undefined, label: "" };
  const all = scope === "all";
  return { many: true, business: all ? undefined : current?.name, label: all ? `All ${branches.length} branches` : `${current?.area} only` };
}

export function ScopeChips({ value, onChange }: { value: Scope; onChange: (s: Scope) => void }) {
  const { current } = useBranch();
  return (
    <ChipGroup
      label="Show counts for"
      options={[
        { value: "one", label: `${current?.area} only` },
        { value: "all", label: "All branches" },
      ]}
      value={value}
      onChange={onChange}
    />
  );
}
