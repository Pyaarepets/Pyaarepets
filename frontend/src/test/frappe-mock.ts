// Fake Frappe server for tests: routes /api/method/<name> and /api/resource/<DocType>[/<name>] calls
// to handlers and records every call.
//   Method handlers are keyed by the method name ("pyaarepets.api.pets.get_home").
//   REST handlers are keyed by HTTP method and path ("GET Pet", "POST Pet", "PUT Pet/PET-1").
import { http, HttpResponse } from "msw";
import { server } from "./server";

export type MockResponse = { status?: number; body?: unknown };
type Handler = (data: Record<string, unknown>) => MockResponse | Promise<MockResponse>;
export type Call = { method: string; httpMethod: string; data: Record<string, unknown> };

/** A whitelisted method's return value. */
export const ok = (message: unknown): MockResponse => ({ status: 200, body: { message } });

/** A REST resource response. */
export const data = (value: unknown): MockResponse => ({ status: 200, body: { data: value } });

/** Frappe-style error body (same shape as frappe.throw responses). */
export const frappeError = (status: number, message: string, exc_type = "ValidationError"): MockResponse => ({
  status,
  body: { exc_type, _server_messages: JSON.stringify([JSON.stringify({ message, raise_exception: 1 })]) },
});

/** Act as a logged-in user: sets Frappe's `user_id` cookie and answers the SDK's session check. */
export function loggedInAs(user: string = PROFILE.email) {
  document.cookie = `user_id=${user}; path=/`;
  return { "frappe.auth.get_logged_user": () => ok(user) };
}

async function readData(request: Request, url: URL): Promise<Record<string, unknown>> {
  if (request.method === "GET" || request.method === "DELETE") return Object.fromEntries(url.searchParams.entries());
  const text = await request.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return Object.fromEntries(new URLSearchParams(text).entries());
  }
}

export function mockFrappe(handlers: Record<string, Handler>) {
  const calls: Call[] = [];
  server.use(
    http.all(/\/api\/(method|resource)\/.+/, async ({ request }) => {
      const url = new URL(request.url);
      const path = decodeURIComponent(url.pathname);
      const method = path.startsWith("/api/method/")
        ? path.replace(/^\/api\/method\//, "")
        : `${request.method} ${path.replace(/^\/api\/resource\//, "")}`;
      const payload = await readData(request, url);
      calls.push({ method, httpMethod: request.method, data: payload });
      const handler = handlers[method];
      const res = handler ? await handler(payload) : { status: 404, body: { exc_type: "DoesNotExistError" } };
      return HttpResponse.json(res.body ?? {}, { status: res.status ?? 200 });
    }),
  );
  return { calls, callsTo: (m: string) => calls.filter((c) => c.method === m) };
}

export const PROFILE = {
  name: "PP-2026-00001",
  full_name: "Asha Patel",
  email: "asha@example.com",
  email_verified: true,
  preferred_language: "en",
  mobile_no: null,
  address: null,
  city: "Surat",
  state: "Gujarat",
  pincode: null,
  profile_image: null,
  notify_reminders: true,
  notify_enquiries: true,
  pets: 2,
  records: 5,
  joined: "2026-12-01",
} as const;

export const ACCOUNT = {
  user: PROFILE.email,
  full_name: PROFILE.full_name,
  is_pet_parent: true,
  is_provider: false,
  business: null as string | null,
  needs_setup: false,
};

/** A signed-in Pet Parent (session, account and profile), plus any extra handlers. */
export function signedInParent(handlers: Record<string, Handler> = {}, account: Partial<typeof ACCOUNT> = {}) {
  return mockFrappe({
    ...loggedInAs(),
    "pyaarepets.api.profile.get_account": () => ok({ ...ACCOUNT, ...account }),
    "pyaarepets.api.profile.get_my_profile": () => ok(PROFILE),
    "GET Chat": () => data([]),
    // The Inbox badge's enquiry lists (parent and business).
    "GET Service Enquiry": () => data([]),
    "pyaarepets.api.provider.list_business_enquiries": () => ok([]),
    ...handlers,
  });
}

/** A signed-in business-only account. */
export const signedInProvider = (handlers: Record<string, Handler> = {}, business = "SP-2026-00001") =>
  signedInParent(handlers, { is_pet_parent: false, is_provider: true, business });
