import { act, renderHook, waitFor } from "@testing-library/react";
import { FrappeProvider } from "frappe-react-sdk";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import * as api from "@/lib/api";
import { FrappeError, toFrappeError } from "@/lib/errors";
import { clearSignupTicket, loadSignupTicket, saveSignupTicket } from "@/lib/signup-ticket";
import { frappeError, mockFrappe, ok } from "@/test/frappe-mock";

const wrapper = ({ children }: { children: ReactNode }) => (
  <FrappeProvider url="" enableSocket={false} swrConfig={{ provider: () => new Map(), dedupingInterval: 0 }}>
    {children}
  </FrappeProvider>
);

describe("API hooks call the documented Frappe methods (docs/08)", () => {
  it.each([
    ["useSendOtp", api.useSendOtp, api.METHODS.sendOtp, { email: "a@b.co", purpose: "signup" }],
    ["useVerifyOtp", api.useVerifyOtp, api.METHODS.verifyOtp, { email: "a@b.co", otp: "123456" }],
    [
      "useCompleteSignup",
      api.useCompleteSignup,
      api.METHODS.completeSignup,
      { signup_token: "t", full_name: "A B", mobile_no: "+919876543210", accept_terms: 1 },
    ],
    ["useUpdateProfile", api.useUpdateProfile, api.METHODS.updateProfile, { city: "Surat" }],
    ["useSetPassword", api.useSetPassword, api.METHODS.setPassword, { new_password: "new-pass-1" }],
  ] as const)("%s POSTs to its method", async (_name, hook, method, params) => {
    const m = mockFrappe({ [method]: () => ok({ done: true }) });
    const { result } = renderHook(() => hook(), { wrapper });
    let value: unknown;
    await act(async () => {
      value = await result.current.call(params as Record<string, unknown>);
    });
    expect(value).toEqual({ done: true });
    expect(m.calls).toEqual([{ method, httpMethod: "POST", data: params }]);
  });

  it("useSocialProviders GETs with redirect_to", async () => {
    const m = mockFrappe({ [api.METHODS.socialProviders]: () => ok([]) });
    const { result } = renderHook(() => api.useSocialProviders("/my-profile"), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual({ message: [] }));
    expect(m.calls[0]).toMatchObject({ httpMethod: "GET", data: { redirect_to: "/my-profile" } });
  });

  it("useMyProfile GETs the profile", async () => {
    const m = mockFrappe({ [api.METHODS.getProfile]: () => ok({ name: "PP-2026-00001" }) });
    const { result } = renderHook(() => api.useMyProfile(), { wrapper });
    await waitFor(() => expect(result.current.data?.message.name).toBe("PP-2026-00001"));
    expect(m.calls[0].httpMethod).toBe("GET");
  });

  it("errors from the SDK become readable FrappeErrors", async () => {
    mockFrappe({ [api.METHODS.sendOtp]: () => frappeError(429, "Please wait 30 seconds.", "RateLimitExceededError") });
    const { result } = renderHook(() => api.useSendOtp(), { wrapper });
    let caught: unknown;
    await act(async () => {
      caught = await result.current.call({ email: "a@b.co", purpose: "login" }).catch((e: unknown) => e);
    });
    const fe = toFrappeError(caught);
    expect(fe).toBeInstanceOf(FrappeError);
    expect(fe.status).toBe(429);
    expect(fe.message).toBe("Please wait 30 seconds.");
    expect(fe.type).toBe("RateLimitExceededError");
  });

  it("Frappe auth: email/password login and logout use Frappe's built-in endpoints", async () => {
    const m = mockFrappe({
      login: () => ({ status: 200, body: { message: "No App", home_page: "/me" } }),
      logout: () => ok(null),
    });
    const { result } = renderHook(() => api.useFrappeAuthApi(), { wrapper });
    await act(async () => {
      const res = await result.current.loginWithUsernamePassword({ username: "a@b.co", password: "pw" });
      expect(res.message).toBe("No App");
      await result.current.logout();
    });
    expect(m.calls.map((c) => [c.method, c.httpMethod])).toEqual([
      ["login", "POST"],
      ["logout", "POST"],
    ]);
    expect(m.calls[0].data).toMatchObject({ usr: "a@b.co", pwd: "pw" });
  });
});

describe("toFrappeError", () => {
  it("handles unknown values and network errors", () => {
    expect(toFrappeError("boom").message).toMatch(/Something went wrong/);
    expect(toFrappeError({ httpStatus: 0 }).message).toMatch(/Network error/);
  });
});

describe("signup ticket storage", () => {
  it("round-trips and clears", () => {
    saveSignupTicket("tok", "a@b.co", 600);
    expect(loadSignupTicket()).toMatchObject({ token: "tok", email: "a@b.co" });
    clearSignupTicket();
    expect(loadSignupTicket()).toBeNull();
  });
  it("expires", () => {
    saveSignupTicket("tok", "a@b.co", -1);
    expect(loadSignupTicket()).toBeNull();
  });
  it("ignores corrupt data", () => {
    sessionStorage.setItem("pp_signup_ticket", "{not json");
    expect(loadSignupTicket()).toBeNull();
  });
});
