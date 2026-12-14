// Shared frappe-react-sdk helpers. Feature-specific calls live in each feature's api.ts.
import { useCallback, useContext, useEffect, useRef } from "react";
import {
  FrappeContext,
  useFrappeCreateDoc,
  useFrappeDeleteDoc,
  useFrappeFileUpload,
  useFrappeGetCall,
  useFrappeGetDoc,
  useFrappeGetDocList,
  useFrappePostCall,
  useFrappeUpdateDoc,
  useSWRConfig,
  type FileArgs,
  type GetDocListArgs,
} from "frappe-react-sdk";

const SWR_OPTIONS = { revalidateOnFocus: false, shouldRetryOnError: false };

/** Cache keys of app data: method calls and REST documents (see the hooks below). */
const isAppKey = (key: unknown) => typeof key === "string" && /^(pyaarepets\.api\.|frappe\.desk\.|doc:)/.test(key);

/** Refresh cached app data after a change (SWR would otherwise dedupe a refetch for 2 s). */
function useRevalidate() {
  const { mutate } = useSWRConfig();
  return useCallback(() => void mutate(isAppKey), [mutate]);
}

/** GET a whitelisted method; `data` is Frappe's `message`. `enabled: false` skips the call. */
export function useGetMethod<T>(method: string, params?: Record<string, unknown>, enabled = true) {
  const key = enabled ? `${method}?${JSON.stringify(params ?? {})}` : null;
  const res = useFrappeGetCall<{ message: T }>(method, params, key, SWR_OPTIONS);
  return { ...res, data: res.data?.message };
}

/**
 * POST a whitelisted method; `call()` resolves with Frappe's `message`, then cached data refreshes
 * (`revalidate: false` skips that when the caller updates the cache itself).
 */
export function usePostMethod<T>(method: string, { revalidate: refresh = true } = {}) {
  const post = useFrappePostCall<{ message: T }>(method);
  const revalidate = useRevalidate();
  const { call: rawCall } = post;
  const call = useCallback(
    async (params: Record<string, unknown>) => {
      const { message } = await rawCall(params);
      if (refresh) revalidate();
      return message;
    },
    [rawCall, revalidate, refresh],
  );
  return { ...post, call };
}

/** The cache key of a useDocList list, to update it in place with SWR's `mutate`. */
export const docListKey = (doctype: string, args?: object) => `doc:${doctype}?${JSON.stringify(args ?? {})}`;

/** List documents through Frappe's REST API (permission-checked on the server). */
export function useDocList<T>(doctype: string, args?: GetDocListArgs<T>, enabled = true) {
  const key = enabled ? docListKey(doctype, args) : null;
  return useFrappeGetDocList<T>(doctype, args, key, SWR_OPTIONS);
}

/** One document with its child tables, through Frappe's REST API. */
export function useDoc<T>(doctype: string, name?: string | null) {
  return useFrappeGetDoc<T>(doctype, name ?? undefined, name ? `doc:${doctype}/${name}` : null, SWR_OPTIONS);
}

/** Fetch a list on demand (e.g. the next page), without caching it. */
export function useLoadDocList<T>(doctype: string) {
  const ctx = useContext(FrappeContext);
  return useCallback((args: GetDocListArgs<T>) => ctx!.db.getDocList<T, T>(doctype, args), [ctx, doctype]);
}

/**
 * Create, update and delete through Frappe's REST API; cached data refreshes after each change
 * (`revalidate: false` skips that when the caller updates the cache itself).
 */
export function useDocActions<T>(doctype: string, { revalidate: refresh = true } = {}) {
  const { createDoc, loading: creating, error: createError } = useFrappeCreateDoc<T>();
  const { updateDoc, loading: updating, error: updateError } = useFrappeUpdateDoc<T>();
  const { deleteDoc, loading: deleting, error: deleteError } = useFrappeDeleteDoc();
  const revalidate = useRevalidate();
  const after = useCallback(
    async <R,>(work: Promise<R>) => {
      const result = await work;
      if (refresh) revalidate();
      return result;
    },
    [revalidate, refresh],
  );
  return {
    create: useCallback((doc: Partial<T>) => after(createDoc(doctype, doc as T)), [after, createDoc, doctype]),
    update: useCallback(
      (name: string, doc: Partial<T>) => after(updateDoc(doctype, name, doc)),
      [after, updateDoc, doctype],
    ),
    remove: useCallback((name: string) => after(deleteDoc(doctype, name)), [after, deleteDoc, doctype]),
    loading: creating || updating || deleting,
    error: createError || updateError || deleteError,
  };
}

/**
 * Frappe's standard upload_file, attached to a document. With a `fieldname`, the field is then set
 * through REST (as Frappe Desk does), so the document's controller runs. Cached data refreshes after.
 */
export function useUpload() {
  const { upload: rawUpload, loading, error } = useFrappeFileUpload();
  const { updateDoc, loading: saving, error: saveError } = useFrappeUpdateDoc();
  const revalidate = useRevalidate();
  const upload = useCallback(
    async (file: File, args: FileArgs<unknown>) => {
      const result = await rawUpload(file, args);
      if (args.fieldname && args.doctype && args.docname) {
        await updateDoc(args.doctype, args.docname, { [args.fieldname]: result.file_url });
      }
      revalidate();
      return result;
    },
    [rawUpload, updateDoc, revalidate],
  );
  return { upload, loading: loading || saving, error: error || saveError };
}

/** Listen to a realtime event pushed by the server (frappe.publish_realtime); no-op without a socket. */
export function useRealtime<T>(event: string, handler: (data: T) => void) {
  const socket = useContext(FrappeContext)?.socket;
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    if (!socket) return;
    const listener = (data: T) => latest.current(data);
    socket.on(event, listener);
    return () => void socket.off(event, listener);
  }, [socket, event]);
}

/** Frappe's built-in auth (email/password login, logout) from the FrappeProvider. */
export function useFrappeAuthApi() {
  const ctx = useContext(FrappeContext);
  if (!ctx) throw new Error("FrappeProvider is missing");
  return ctx.auth;
}
