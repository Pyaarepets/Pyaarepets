// Fake Frappe backend for component tests: routes /api/method/<name> to handlers.
import { vi } from "vitest";

export type MockResponse = { status?: number; body?: unknown };
type Handler = (data: Record<string, unknown>, init: RequestInit) => MockResponse | Promise<MockResponse>;

export const ok = (message: unknown): MockResponse => ({ status: 200, body: { message } });

/** Frappe-style error body (same shape as frappe.throw responses). */
export const frappeError = (status: number, message: string, exc_type = "ValidationError"): MockResponse => ({
  status,
  body: { exc_type, _server_messages: JSON.stringify([JSON.stringify({ message })]) },
});

export type Call = { method: string; httpMethod: string; data: Record<string, unknown> };

export function mockFrappe(handlers: Record<string, Handler>) {
  const calls: Call[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), "http://localhost");
    const method = url.pathname.replace(/^\/api\/method\//, "");
    const data: Record<string, unknown> =
      init.body ? JSON.parse(String(init.body)) : Object.fromEntries(url.searchParams.entries());
    calls.push({ method, httpMethod: init.method || "GET", data });
    const handler = handlers[method];
    const res = handler ? await handler(data, init) : { status: 404, body: { exc_type: "NotFound" } };
    return new Response(JSON.stringify(res.body ?? {}), {
      status: res.status ?? 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, fetchMock, callsTo: (m: string) => calls.filter((c) => c.method === m) };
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
  pincode: null,
  profile_image: null,
  has_password: false,
  login_methods: { email_otp: true, email_password: false, google: true, mobile_otp: false },
} as const;
