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

/** Extract a human-readable message from a Frappe error response body. */
export function parseFrappeError(body: unknown, status: number): FrappeError {
  const fallback =
    status === 429
      ? "Too many attempts. Please wait a moment and try again."
      : status === 401 || status === 403
        ? "Please log in to continue."
        : status === 0
          ? "Network error. Check your connection and try again."
          : "Something went wrong. Please try again.";

  if (!body || typeof body !== "object") return new FrappeError(fallback, status);
  const b = body as Record<string, unknown>;
  const type = typeof b.exc_type === "string" ? b.exc_type : null;

  if (typeof b._server_messages === "string") {
    try {
      const outer = JSON.parse(b._server_messages) as unknown[];
      for (const item of outer) {
        const parsed = typeof item === "string" ? JSON.parse(item) : item;
        const msg = (parsed as { message?: unknown })?.message;
        if (typeof msg === "string" && msg.trim()) return new FrappeError(stripHtml(msg), status, type);
      }
    } catch {
      // fall through to other fields
    }
  }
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
