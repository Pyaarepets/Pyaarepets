// Turn Frappe errors (frappe-react-sdk / frappe-js-sdk error objects, or raw Frappe error bodies)
// into one readable message.

export class FrappeError extends Error {
  status: number;
  type: string | null;

  constructor(message: string, status: number, type: string | null = null) {
    super(message);
    this.name = "FrappeError";
    this.status = status;
    this.type = type;
  }
}

const stripHtml = (s: string) => s.replace(/<[^>]*>/g, "").trim();

const GENERAL = "Something went wrong on our side. Please try again in a moment.";
const NO_ACCESS = "You don't have access to this. Please log in again, or contact support if it keeps happening.";
// Frappe's own permission wording names users and DocTypes; never show it to people.
const FRAPPE_PERMISSION_TEXT = /does not have (doctype )?access|not permitted|no permission|insufficient permission/i;

type ServerMessage = { message?: unknown; raise_exception?: unknown };

/** Frappe's _server_messages: a JSON list of JSON-encoded message objects. */
function serverMessages(raw: unknown): ServerMessage[] {
  if (typeof raw !== "string") return [];
  try {
    return (JSON.parse(raw) as unknown[]).map((item) => (typeof item === "string" ? JSON.parse(item) : item) as ServerMessage);
  } catch {
    return [];
  }
}

/**
 * Extract a human-readable message from a Frappe error response body.
 * Only the thrown message counts (Frappe also sends stray notes, e.g. failed soft permission checks),
 * and server faults or Frappe's internal permission text become a general message.
 */
export function parseFrappeError(body: unknown, status: number): FrappeError {
  const fallback =
    status === 429
      ? "Too many attempts. Please wait a moment and try again."
      : status === 401
        ? "Please log in to continue."
        : status === 403
          ? NO_ACCESS
          : status === 0
            ? "Network error. Check your connection and try again."
            : GENERAL;

  if (!body || typeof body !== "object") return new FrappeError(fallback, status);
  const b = body as Record<string, unknown>;
  const type = typeof b.exc_type === "string" ? b.exc_type : null;
  if (status >= 500) return new FrappeError(GENERAL, status, type);

  const messages = serverMessages(b._server_messages).filter((m) => typeof m.message === "string" && m.message.trim());
  const thrown = messages.find((m) => m.raise_exception) ?? messages.at(-1);
  const text = thrown ? stripHtml(thrown.message as string) : "";
  if (text) return new FrappeError(FRAPPE_PERMISSION_TEXT.test(text) ? NO_ACCESS : text, status, type);

  if (typeof b.message === "string" && b.message.trim() && status >= 400 && b.message !== "There was an error.") {
    return new FrappeError(stripHtml(b.message), status, type);
  }
  return new FrappeError(fallback, status, type);
}

/** Normalise anything thrown by frappe-react-sdk calls. */
export function toFrappeError(err: unknown): FrappeError {
  if (err instanceof FrappeError) return err;
  if (err && typeof err === "object" && "httpStatus" in err) {
    return parseFrappeError(err, Number((err as { httpStatus: unknown }).httpStatus) || 0);
  }
  return new FrappeError("Something went wrong. Please try again.", 0);
}
