// Route /api/method/<name> calls to handlers and record every call.
import { http, HttpResponse } from "msw";
import { server } from "./server";

export type MockResponse = { status?: number; body?: unknown };
type Handler = (data: Record<string, unknown>) => MockResponse | Promise<MockResponse>;
export type Call = { method: string; httpMethod: string; data: Record<string, unknown> };

export const ok = (message: unknown): MockResponse => ({ status: 200, body: { message } });

/** Frappe-style error body (same shape as frappe.throw responses). */
export const frappeError = (status: number, message: string, exc_type = "ValidationError"): MockResponse => ({
  status,
  body: { exc_type, _server_messages: JSON.stringify([JSON.stringify({ message })]) },
});

/**
 * Act as a logged-in user: sets Frappe's `user_id` cookie and returns the handler for the
 * session check frappe-react-sdk makes. Use as `mockFrappe({ ...loggedInAs(), ... })`.
 */
export function loggedInAs(user: string = PROFILE.email) {
  document.cookie = `user_id=${user}; path=/`;
  return { "frappe.auth.get_logged_user": () => ok(user) };
}

export function mockFrappe(handlers: Record<string, Handler>) {
  const calls: Call[] = [];
  server.use(
    http.all(/\/api\/method\/.+/, async ({ request }) => {
      const url = new URL(request.url);
      const method = url.pathname.replace(/^\/api\/method\//, "");
      let data: Record<string, unknown> = Object.fromEntries(url.searchParams.entries());
      if (request.method !== "GET") {
        const text = await request.text();
        if (text) {
          try {
            data = JSON.parse(text);
          } catch {
            data = Object.fromEntries(new URLSearchParams(text).entries());
          }
        }
      }
      calls.push({ method, httpMethod: request.method, data });
      const handler = handlers[method];
      const res = handler ? await handler(data) : { status: 404, body: { exc_type: "DoesNotExistError" } };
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
  mobile_no: "+919876543210",
  mobile_verified: false,
  preferred_language: "en",
  address: null,
  city: "Surat",
  state: "Gujarat",
  pincode: null,
  profile_image: null,
  has_password: false,
  login_methods: { email_otp: true, email_password: false, google: true, mobile_otp: false },
  accepted_terms_on: "2026-11-29 10:00:00",
  privacy_accepted_on: "2026-11-29 10:00:00",
  marketing_consent: false,
  marketing_consent_on: null,
  notify_reminders: true,
  notify_enquiries: true,
  onboarding_complete: true,
  business: null,
} as const;

/** Mocks a signed-in, onboarded Pet Parent (session + profile), plus any extra handlers. */
export function signedInParent(handlers: Record<string, Handler> = {}, profile: Record<string, unknown> = {}) {
  return mockFrappe({
    ...loggedInAs(),
    "pyaarepets.api.profile.get_my_profile": () => ok({ ...PROFILE, ...profile }),
    ...handlers,
  });
}
