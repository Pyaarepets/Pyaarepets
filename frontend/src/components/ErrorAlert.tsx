import { toFrappeError } from "@/lib/errors";
import { Alert } from "./ui";

/**
 * The one way to show an error that is not about a single field: server, network or form-level
 * errors (e.g. "We can't send email right now."). Field mistakes stay under their field.
 * Accepts a message string or anything thrown by an API call.
 */
export function ErrorAlert({ error }: { error: unknown }) {
  if (!error) return null;
  const message = typeof error === "string" ? error : toFrappeError(error).message;
  return <Alert tone="error">{message}</Alert>;
}
