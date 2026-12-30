import { useBusinessActions, type Business } from "@/features/business/api";

/** Save one child table of the business. */
export function useSaveTable(business: Business, setSaved: (saved: boolean) => void) {
  const { update, loading, error } = useBusinessActions();
  const save = (table: Partial<Business>) =>
    update(business.name, table).then(
      () => setSaved(true),
      () => undefined,
    );
  return { save, loading, error };
}
