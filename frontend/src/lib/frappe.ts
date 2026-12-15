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
const APP_KEY = /^(pyaarepets\.api\.|frappe\.desk\.|doc:)/;
/**
 * Data a save elsewhere never changes: chats (kept current in place by realtime events, see chat/api.ts)
 * and the breed, service and category lists. They are not refetched after each save.
 */
const STABLE_KEY = /^(doc:(Chat|Chat Message|Breed|Service|Service Category)[?/]|pyaarepets\.api\.care\.list_categories\?)/;
const isAppKey = (key: unknown) => typeof key === "string" && APP_KEY.test(key) && !STABLE_KEY.test(key);

/** Whether a cache key is about one document: `doc:Pet/PET-1`, or a method called with `"PET-1"`. */
const isAbout = (key: string, name: string) => key.endsWith(`/${name}`) || key.includes(`"${name}"`);
const without = (name: string) => (rows: unknown) =>
  Array.isArray(rows) ? rows.filter((row: { name?: string }) => row?.name !== name) : rows;

/**
 * Refresh cached app data after a change (SWR would otherwise dedupe a refetch for 2 s).
 * After a delete, the deleted document leaves cached lists at once and its own data is not refetched (it would 404).
 */
function useRevalidate() {
  const { mutate } = useSWRConfig();
  return useCallback(
    (deleted?: string) => {
      if (!deleted) return void mutate(isAppKey);
      void mutate((key) => isAppKey(key) && !isAbout(key as string, deleted), without(deleted));
    },
    [mutate],
  );
}

/**
 * GET a whitelisted method; `data` is Frappe's `message`. `enabled: false` skips the call.
 * `keepPrevious` keeps the last result on screen while new params load (filters, search).
 */
export function useGetMethod<T>(method: string, params?: Record<string, unknown>, enabled = true, keepPrevious = false) {
  const key = enabled ? `${method}?${JSON.stringify(params ?? {})}` : null;
  const res = useFrappeGetCall<{ message: T }>(method, params, key, { ...SWR_OPTIONS, keepPreviousData: keepPrevious });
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
    async <R,>(work: Promise<R>, deleted?: string) => {
      const result = await work;
      if (refresh) revalidate(deleted);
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
    remove: useCallback((name: string) => after(deleteDoc(doctype, name), name), [after, deleteDoc, doctype]),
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

/**
 * The logged-in user from Frappe's `user_id` cookie (null for visitors), with no request. Sign-in and
 * sign-out reload the page; an expired session makes the next API call fail and Frappe resets the cookie.
 */
export function sessionUser(): string | null {
  const match = /(?:^|;\s*)user_id=([^;]*)/.exec(document.cookie);
  const user = match ? decodeURIComponent(match[1]) : "";
  return user && user !== "Guest" ? user : null;
}

/** Frappe's built-in auth (email/password login, logout) from the FrappeProvider. */
export function useFrappeAuthApi() {
  const ctx = useContext(FrappeContext);
  if (!ctx) throw new Error("FrappeProvider is missing");
  return ctx.auth;
}
