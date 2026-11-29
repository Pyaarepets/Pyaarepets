import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PROFILE_METHODS, useMyProfile, useSetPassword, useUpdateProfile } from "@/features/profile/api";
import { mockFrappe, ok } from "@/test/frappe-mock";
import { FrappeWrapper as wrapper } from "@/test/hooks";

describe("profile API hooks call the documented Frappe methods (docs/08)", () => {
  it.each([
    ["useUpdateProfile", useUpdateProfile, PROFILE_METHODS.updateProfile, { city: "Surat" }],
    ["useSetPassword", useSetPassword, PROFILE_METHODS.setPassword, { new_password: "new-pass-1" }],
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

  it("useMyProfile GETs the profile", async () => {
    const m = mockFrappe({ [PROFILE_METHODS.getProfile]: () => ok({ name: "PP-2026-00001" }) });
    const { result } = renderHook(() => useMyProfile(), { wrapper });
    await waitFor(() => expect(result.current.data?.message.name).toBe("PP-2026-00001"));
    expect(m.calls[0].httpMethod).toBe("GET");
  });
});
