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
const NOT_FOUND = "We couldn't find this. It may have been deleted, or the link is wrong.";
const BAD_PDF = "This PDF can't be opened. It may be damaged. Please upload a different file.";
const TOO_MANY = "Too many attempts. Please wait a few minutes and try again.";
const NO_ACCESS = "You don't have access to this. Please log in again, or contact support if it keeps happening.";
// Frappe's own permission wording names users and DocTypes; never show it to people.
const FRAPPE_PERMISSION_TEXT = /does not have (doctype )?access|not permitted|no permission|insufficient permission/i;

// Frappe's "{DocType} {name} not found"; our own not-found messages are written for people.
const FRAPPE_NOT_FOUND_TEXT = / not found$/i;
const FRAPPE_RATE_LIMIT_TEXT = /^You hit the rate limit/i;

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
      ? TOO_MANY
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
  // Frappe fails with a server error on a damaged PDF; that is the file's problem, not ours.
  if (type === "PdfReadError") return new FrappeError(BAD_PDF, status, type);
  if (status >= 500) return new FrappeError(GENERAL, status, type);

  const messages = serverMessages(b._server_messages).filter((m) => typeof m.message === "string" && m.message.trim());
  const thrown = messages.find((m) => m.raise_exception) ?? messages.at(-1);
  const text = thrown ? stripHtml(thrown.message as string) : "";
  // Frappe's own wording names internal records ("Pet PET-2026-00001 not found") or reads awkwardly.
  if (text && type === "DoesNotExistError" && FRAPPE_NOT_FOUND_TEXT.test(text)) {
    return new FrappeError(NOT_FOUND, status, type);
  }
  if (FRAPPE_RATE_LIMIT_TEXT.test(text)) return new FrappeError(TOO_MANY, status, type);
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
