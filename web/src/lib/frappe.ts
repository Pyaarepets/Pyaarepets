// Minimal Frappe API client.
//
// In the browser, requests go to the same origin (/api/method/...), and Next.js rewrites them
// to the Frappe server (see next.config.ts). Frappe's own `sid` session cookie therefore lives
// on the web app's domain as an HttpOnly cookie, and no token is ever stored in JavaScript.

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
        if (typeof msg === "string" && msg.trim()) {
          return new FrappeError(stripHtml(msg), status, type);
        }
      }
    } catch {
      // fall through to other fields
    }
  }
  if (typeof b.message === "string" && b.message.trim() && status >= 400) {
    return new FrappeError(stripHtml(b.message), status, type);
  }
  return new FrappeError(fallback, status, type);
}

type CallOptions = {
  method?: "GET" | "POST" | "PUT";
  data?: Record<string, unknown>;
};

/** Call a whitelisted Frappe method: /api/method/<path>. Returns `message`. */
export async function frappeCall<T>(path: string, { method = "POST", data }: CallOptions = {}): Promise<T> {
  let url = `/api/method/${path}`;
  const init: RequestInit = {
    method,
    credentials: "same-origin",
    headers: { Accept: "application/json" },
  };

  if (method === "GET" && data) {
    const qs = new URLSearchParams(
      Object.entries(data)
        .filter(([, v]) => v !== undefined && v !== null)
        .map(([k, v]) => [k, String(v)]),
    );
    url += `?${qs}`;
  } else if (data) {
    init.headers = { ...init.headers, "Content-Type": "application/json" };
    init.body = JSON.stringify(data);
  }

  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new FrappeError("Network error. Check your connection and try again.", 0);
  }

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // non-JSON (e.g. proxy error page)
  }

  if (!res.ok) throw parseFrappeError(body, res.status);
  return (body as { message: T } | null)?.message as T;
}
