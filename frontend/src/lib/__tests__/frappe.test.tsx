import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FrappeError, toFrappeError } from "@/lib/errors";
import { useFrappeAuthApi, usePostMethod } from "@/lib/frappe";
import { frappeError, mockFrappe, ok } from "@/test/frappe-mock";
import { FrappeWrapper as wrapper } from "@/test/hooks";

describe("shared frappe-react-sdk helpers", () => {
  it("usePostMethod resolves with Frappe's message", async () => {
    mockFrappe({ "x.y": () => ok({ a: 1 }) });
    const { result } = renderHook(() => usePostMethod<{ a: number }>("x.y"), { wrapper });
    await act(async () => {
      expect(await result.current.call({})).toEqual({ a: 1 });
    });
  });

  it("errors become readable FrappeErrors", async () => {
    mockFrappe({ "x.y": () => frappeError(429, "Please wait 30 seconds.", "RateLimitExceededError") });
    const { result } = renderHook(() => usePostMethod("x.y"), { wrapper });
    let caught: unknown;
    await act(async () => {
      caught = await result.current.call({}).catch((e: unknown) => e);
    });
    const fe = toFrappeError(caught);
    expect(fe).toBeInstanceOf(FrappeError);
    expect([fe.status, fe.message, fe.type]).toEqual([429, "Please wait 30 seconds.", "RateLimitExceededError"]);
  });

  it("useFrappeAuthApi: email/password login and logout use Frappe's built-in endpoints", async () => {
    const m = mockFrappe({
      login: () => ({ status: 200, body: { message: "No App", home_page: "/me" } }),
      logout: () => ok(null),
    });
    const { result } = renderHook(() => useFrappeAuthApi(), { wrapper });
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

  it("toFrappeError handles unknown values and network errors", () => {
    expect(toFrappeError("boom").message).toMatch(/Something went wrong/);
    expect(toFrappeError({ httpStatus: 0 }).message).toMatch(/Network error/);
  });
});
