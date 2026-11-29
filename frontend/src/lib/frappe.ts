// Shared frappe-react-sdk helpers. Feature-specific calls live in each feature's api.ts.
import { useCallback, useContext } from "react";
import { FrappeContext, useFrappePostCall } from "frappe-react-sdk";

/** useFrappePostCall, but `call()` resolves with Frappe's `message` (the method's return value). */
export function usePostMethod<T>(method: string) {
  const post = useFrappePostCall<{ message: T }>(method);
  const { call: rawCall } = post;
  const call = useCallback(
    async (params: Record<string, unknown>) => (await rawCall(params)).message,
    [rawCall],
  );
  return { ...post, call };
}

/** Frappe's built-in auth (email/password login, logout) from the FrappeProvider. */
export function useFrappeAuthApi() {
  const ctx = useContext(FrappeContext);
  if (!ctx) throw new Error("FrappeProvider is missing");
  return ctx.auth;
}
