import { Note } from "@/components/ui";

/** Shown wherever health records appear (design v3.1). */
export function Disclaimer() {
  return (
    <Note icon="info">
      PyaarePets keeps your records organised. It doesn't give medical advice. Talk to your vet about any health
      concern.
    </Note>
  );
}
