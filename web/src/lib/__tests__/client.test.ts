// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import * as api from "@/lib/api";
import { FrappeError, frappeCall } from "@/lib/frappe";
import { clearSignupTicket, loadSignupTicket, saveSignupTicket } from "@/lib/signup-ticket";
import { mockFrappe, ok } from "@/test/frappe-mock";

describe("frappeCall", () => {
  it("POSTs JSON to /api/method and returns `message`", async () => {
    const m = mockFrappe({ "x.y": () => ok({ a: 1 }) });
    await expect(frappeCall("x.y", { data: { k: "v" } })).resolves.toEqual({ a: 1 });
    const [url, init] = m.fetchMock.mock.calls[0];
    expect(url).toBe("/api/method/x.y");
    expect(init).toMatchObject({ method: "POST", credentials: "same-origin", body: '{"k":"v"}' });
  });

  it("encodes GET params and skips undefined/null", async () => {
    const m = mockFrappe({ "x.y": () => ok(1) });
    await frappeCall("x.y", { method: "GET", data: { a: "1 2", b: undefined, c: null } });
    expect(m.fetchMock.mock.calls[0][0]).toBe("/api/method/x.y?a=1+2");
  });

  it("throws FrappeError with status and message", async () => {
    mockFrappe({ "x.y": () => ({ status: 417, body: { _server_messages: JSON.stringify([JSON.stringify({ message: "Nope" })]) } }) });
    await expect(frappeCall("x.y")).rejects.toMatchObject({ name: "FrappeError", status: 417, message: "Nope" });
  });

  it("handles non-JSON error bodies", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>bad gateway</html>", { status: 502 })));
    await expect(frappeCall("x.y")).rejects.toMatchObject({ status: 502, message: "Something went wrong. Please try again." });
  });

  it("maps network failures", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("offline"))));
    const err = (await frappeCall("x.y").catch((e: unknown) => e)) as FrappeError;
    expect(err).toBeInstanceOf(FrappeError);
    expect(err.status).toBe(0);
  });
});

describe("api wrappers hit the documented endpoints (docs/08)", () => {
  it.each([
    ["sendOtp", () => api.sendOtp("+919876543210"), "pyaarepets.api.auth.send_otp", "POST", { mobile_no: "+919876543210" }],
    ["verifyOtp", () => api.verifyOtp("+919876543210", "123456"), "pyaarepets.api.auth.verify_otp", "POST", { mobile_no: "+919876543210", otp: "123456" }],
    ["completeSignup", () => api.completeSignup({ signup_token: "t", full_name: "A B", account_type: "Pet Parent", email: "", accept_terms: true }), "pyaarepets.api.auth.complete_signup", "POST", { signup_token: "t", full_name: "A B", account_type: "Pet Parent", accept_terms: 1 }],
    ["getSocialProviders", () => api.getSocialProviders("/profile"), "pyaarepets.api.auth.get_social_login_providers", "GET", { redirect_to: "/profile" }],
    ["loginWithPassword", () => api.loginWithPassword("a@b.co", "pw"), "login", "POST", { usr: "a@b.co", pwd: "pw" }],
    ["logout", () => api.logout(), "logout", "POST", {}],
    ["getMyProfile", () => api.getMyProfile(), "pyaarepets.api.profile.get_my_profile", "GET", {}],
    ["updateMyProfile", () => api.updateMyProfile({ city: "Surat" }), "pyaarepets.api.profile.update_my_profile", "POST", { city: "Surat" }],
    ["setPassword", () => api.setPassword("new-pass-1", ""), "pyaarepets.api.profile.set_password", "POST", { new_password: "new-pass-1" }],
  ] as const)("%s", async (_name, call, method, httpMethod, data) => {
    const m = mockFrappe({ [method]: () => ok(null) });
    await call();
    expect(m.calls).toEqual([{ method, httpMethod, data }]);
  });
});

describe("signup ticket storage", () => {
  it("round-trips and clears", () => {
    saveSignupTicket("tok", "+919876543210", 600);
    expect(loadSignupTicket()).toMatchObject({ token: "tok", mobile: "+919876543210" });
    clearSignupTicket();
    expect(loadSignupTicket()).toBeNull();
  });

  it("expires", () => {
    saveSignupTicket("tok", "+919876543210", -1);
    expect(loadSignupTicket()).toBeNull();
  });

  it("ignores corrupt data", () => {
    sessionStorage.setItem("pp_signup_ticket", "{not json");
    expect(loadSignupTicket()).toBeNull();
  });
});
