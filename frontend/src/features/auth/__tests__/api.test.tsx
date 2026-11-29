import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AUTH_METHODS, useCompleteSignup, useSendOtp, useSocialProviders, useVerifyOtp } from "@/features/auth/api";
import { mockFrappe, ok } from "@/test/frappe-mock";
import { FrappeWrapper as wrapper } from "@/test/hooks";

describe("auth API hooks call the documented Frappe methods (docs/08)", () => {
  it.each([
    ["useSendOtp", useSendOtp, AUTH_METHODS.sendOtp, { email: "a@b.co", purpose: "signup" }],
    ["useVerifyOtp", useVerifyOtp, AUTH_METHODS.verifyOtp, { email: "a@b.co", otp: "123456" }],
    [
      "useCompleteSignup",
      useCompleteSignup,
      AUTH_METHODS.completeSignup,
      { signup_token: "t", full_name: "A B", mobile_no: "+919876543210", accept_terms: 1 },
    ],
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
    const m = mockFrappe({ [AUTH_METHODS.socialProviders]: () => ok([]) });
    const { result } = renderHook(() => useSocialProviders("/my-profile"), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual({ message: [] }));
    expect(m.calls[0]).toMatchObject({ httpMethod: "GET", data: { redirect_to: "/my-profile" } });
  });
});
