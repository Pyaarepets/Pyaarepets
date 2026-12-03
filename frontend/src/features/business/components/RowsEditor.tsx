import type { ReactNode } from "react";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Alert, Button, Card } from "@/components/ui";

/** Card with a title, the rows, and a save button with its messages. */
export function RowsCard({
  title,
  hint,
  children,
  problem,
  error,
  saved,
  loading,
  onSave,
  actions,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  problem?: string;
  error?: unknown;
  saved: boolean;
  loading: boolean;
  onSave: () => void;
  actions?: ReactNode;
}) {
  return (
    <Card>
      <h2 className="text-lg font-semibold">{title}</h2>
      {hint && <p className="text-sm text-ink-muted">{hint}</p>}
      <div className="mt-3 space-y-2">{children}</div>
      {problem && <p className="mt-2 text-sm text-danger">{problem}</p>}
      {saved && <Alert tone="success">Saved.</Alert>}
      <ErrorAlert error={error} />
      <div className="mt-3 flex flex-wrap gap-3">
        {actions}
        <Button loading={loading} onClick={onSave}>
          Save {title.toLowerCase()}
        </Button>
      </div>
    </Card>
  );
}
