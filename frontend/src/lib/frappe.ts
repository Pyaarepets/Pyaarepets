// Shared frappe-react-sdk helpers. Feature-specific calls live in each feature's api.ts.
import { useCallback, useContext } from "react";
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

/** POST a whitelisted method; `call()` resolves with Frappe's `message`, then cached data refreshes. */
export function usePostMethod<T>(method: string) {
  const post = useFrappePostCall<{ message: T }>(method);
  const revalidate = useRevalidate();
  const { call: rawCall } = post;
  const call = useCallback(
    async (params: Record<string, unknown>) => {
      const { message } = await rawCall(params);
      revalidate();
      return message;
    },
    [rawCall, revalidate],
  );
  return { ...post, call };
}

/** List documents through Frappe's REST API (permission-checked on the server). */
export function useDocList<T>(doctype: string, args?: GetDocListArgs<T>, enabled = true) {
  const key = enabled ? `doc:${doctype}?${JSON.stringify(args ?? {})}` : null;
  return useFrappeGetDocList<T>(doctype, args, key, SWR_OPTIONS);
}

/** One document with its child tables, through Frappe's REST API. */
export function useDoc<T>(doctype: string, name?: string | null) {
  return useFrappeGetDoc<T>(doctype, name ?? undefined, name ? `doc:${doctype}/${name}` : null, SWR_OPTIONS);
}

/** Create, update and delete through Frappe's REST API; cached data refreshes after each change. */
export function useDocActions<T>(doctype: string) {
  const { createDoc, loading: creating, error: createError } = useFrappeCreateDoc<T>();
  const { updateDoc, loading: updating, error: updateError } = useFrappeUpdateDoc<T>();
  const { deleteDoc, loading: deleting, error: deleteError } = useFrappeDeleteDoc();
  const revalidate = useRevalidate();
  const after = useCallback(
    async <R,>(work: Promise<R>) => {
      const result = await work;
      revalidate();
      return result;
    },
    [revalidate],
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

/** Frappe's built-in auth (email/password login, logout) from the FrappeProvider. */
export function useFrappeAuthApi() {
  const ctx = useContext(FrappeContext);
  if (!ctx) throw new Error("FrappeProvider is missing");
  return ctx.auth;
}
