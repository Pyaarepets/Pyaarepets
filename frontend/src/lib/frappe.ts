// Shared frappe-react-sdk helpers. Feature-specific calls live in each feature's api.ts.
import { useCallback, useContext } from "react";
import { FrappeContext, useFrappeGetCall, useFrappePostCall, useSWRConfig } from "frappe-react-sdk";

/** Cache keys of GET method calls (`pyaarepets.api.…` / `frappe.desk.…`), see useGetMethod. */
const isMethodKey = (key: unknown) => typeof key === "string" && /^(pyaarepets\.api|frappe\.desk)\./.test(key);

/**
 * useFrappePostCall, but `call()` resolves with Frappe's `message` (the method's return value).
 * After a successful call every cached method result is revalidated, so lists and details never
 * show data from before the change (SWR would otherwise dedupe a refetch within 2 seconds).
 */
export function usePostMethod<T>(method: string) {
  const post = useFrappePostCall<{ message: T }>(method);
  const { mutate } = useSWRConfig();
  const { call: rawCall } = post;
  const call = useCallback(
    async (params: Record<string, unknown>) => {
      const { message } = await rawCall(params);
      void mutate(isMethodKey);
      return message;
    },
    [rawCall, mutate],
  );
  return { ...post, call };
}

/**
 * GET a whitelisted method; `data` is Frappe's `message`. Pass `enabled: false` to skip the call
 * (e.g. until a required id is known). `mutate()` re-fetches.
 */
export function useGetMethod<T>(method: string, params?: Record<string, unknown>, enabled = true) {
  const key = enabled ? `${method}?${JSON.stringify(params ?? {})}` : null;
  const res = useFrappeGetCall<{ message: T }>(method, params, key, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });
  return { ...res, data: res.data?.message };
}

/** Frappe's built-in auth (email/password login, logout) from the FrappeProvider. */
export function useFrappeAuthApi() {
  const ctx = useContext(FrappeContext);
  if (!ctx) throw new Error("FrappeProvider is missing");
  return ctx.auth;
}

