import { act, renderHook, waitFor } from "@testing-library/react";
import { FrappeProvider } from "frappe-react-sdk";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { FrappeError, toFrappeError } from "@/lib/errors";
import {
  useDoc,
  useDocList,
  useFrappeAuthApi,
  useGetMethod,
  usePostMethod,
  docListKey,
  useDocActions,
  useLoadDocList,
  useRealtime,
  sessionUser,
  useUpload,
} from "@/lib/frappe";
import { data, frappeError, mockFrappe, ok } from "@/test/frappe-mock";
import { FrappeWrapper as wrapper, WithSocket } from "@/test/hooks";
import { fakeSocket } from "@/test/socket";

describe("shared frappe-react-sdk helpers", () => {
  it("useUpload sets the attached field over REST so the document's controller runs (regression)", async () => {
    // Frappe's upload_file only creates the File; Desk sets the field in a second request.
    const m = mockFrappe({
      upload_file: () => ok({ name: "F-1", file_url: "/files/milo.jpg" }),
      "PUT Pet/PET-1": () => data({ name: "PET-1", photo: "/files/milo.jpg" }),
    });
    const { result } = renderHook(() => useUpload(), { wrapper });
    await act(async () => {
      await result.current.upload(new File(["x"], "milo.jpg", { type: "image/jpeg" }), {
        doctype: "Pet",
        docname: "PET-1",
        fieldname: "photo",
        isPrivate: false,
      });
    });
    expect(m.callsTo("upload_file")).toHaveLength(1);
    expect(m.callsTo("PUT Pet/PET-1")[0]?.data).toEqual({ photo: "/files/milo.jpg" });
  });

  it("usePostMethod resolves with Frappe's message", async () => {
    mockFrappe({ "x.y": () => ok({ a: 1 }) });
    const { result } = renderHook(() => usePostMethod<{ a: number }>("x.y"), { wrapper });
    await act(async () => {
      expect(await result.current.call({})).toEqual({ a: 1 });
    });
  });

  it("useGetMethod returns the message, and skips the call when disabled", async () => {
    const m = mockFrappe({ "pyaarepets.api.x.list": () => ok([1, 2]) });
    const { result } = renderHook(() => useGetMethod<number[]>("pyaarepets.api.x.list", { a: 1 }), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual([1, 2]));
    expect(m.callsTo("pyaarepets.api.x.list")[0].data).toEqual({ a: "1" });
    renderHook(() => useGetMethod("pyaarepets.api.x.other", undefined, false), { wrapper });
    expect(m.callsTo("pyaarepets.api.x.other")).toHaveLength(0);
  });

  it("a successful POST refreshes cached lists, even inside SWR's 2 s dedupe window (regression)", async () => {
    // The app's real SWR settings (default dedupingInterval), not the test wrapper's.
    const appWrapper = ({ children }: { children: ReactNode }) => (
      <FrappeProvider url="" enableSocket={false} swrConfig={{ provider: () => new Map() }}>
        {children}
      </FrappeProvider>
    );
    let records = ["old"];
    const m = mockFrappe({
      "pyaarepets.api.pets.list_records": () => ok(records),
      "pyaarepets.api.pets.add_record": () => {
        records = ["new", "old"];
        return ok({});
      },
    });
    const { result } = renderHook(
      () => ({ list: useGetMethod<string[]>("pyaarepets.api.pets.list_records"), add: usePostMethod("pyaarepets.api.pets.add_record") }),
      { wrapper: appWrapper },
    );
    await waitFor(() => expect(result.current.list.data).toEqual(["old"]));
    await act(async () => {
      await result.current.add.call({});
    });
    await waitFor(() => expect(result.current.list.data).toEqual(["new", "old"]));
    expect(m.callsTo("pyaarepets.api.pets.list_records")).toHaveLength(2);
  });

  it("a save doesn't refetch chats or master lists (they never change because of it)", async () => {
    const appWrapper = ({ children }: { children: ReactNode }) => (
      <FrappeProvider url="" enableSocket={false} swrConfig={{ provider: () => new Map() }}>
        {children}
      </FrappeProvider>
    );
    const m = mockFrappe({
      "GET Chat": () => data([]),
      "GET Breed": () => data([]),
      "pyaarepets.api.pets.get_home": () => ok({}),
      "pyaarepets.api.pets.save": () => ok({}),
    });
    const { result } = renderHook(
      () => ({
        chats: useDocList("Chat"),
        breeds: useDocList("Breed"),
        home: useGetMethod("pyaarepets.api.pets.get_home"),
        save: usePostMethod("pyaarepets.api.pets.save"),
      }),
      { wrapper: appWrapper },
    );
    await waitFor(() => expect(result.current.home.data).toEqual({}));
    await waitFor(() => expect(result.current.chats.data).toEqual([]));
    await act(async () => {
      await result.current.save.call({});
    });
    await waitFor(() => expect(m.callsTo("pyaarepets.api.pets.get_home")).toHaveLength(2));
    expect(m.callsTo("GET Chat")).toHaveLength(1);
    expect(m.callsTo("GET Breed")).toHaveLength(1);
  });

  it("a delete drops the record from cached lists and never refetches the deleted record (regression)", async () => {
    const appWrapper = ({ children }: { children: ReactNode }) => (
      <FrappeProvider url="" enableSocket={false} swrConfig={{ provider: () => new Map() }}>
        {children}
      </FrappeProvider>
    );
    let pets = [{ name: "PET-1" }, { name: "PET-2" }];
    const m = mockFrappe({
      "GET Pet": () => data(pets),
      "GET Pet/PET-1": () => data({ name: "PET-1" }),
      "pyaarepets.api.pets.get_delete_summary": () => ok({ records: 0 }),
      "DELETE Pet/PET-1": () => {
        pets = [{ name: "PET-2" }];
        return data("ok");
      },
    });
    const { result } = renderHook(
      () => ({
        list: useDocList<{ name: string }>("Pet"),
        pet: useDoc("Pet", "PET-1"),
        summary: useGetMethod("pyaarepets.api.pets.get_delete_summary", { pet: "PET-1" }),
        actions: useDocActions("Pet"),
      }),
      { wrapper: appWrapper },
    );
    await waitFor(() => expect(result.current.list.data).toHaveLength(2));
    await waitFor(() => expect(result.current.summary.data).toEqual({ records: 0 }));
    await act(async () => {
      await result.current.actions.remove("PET-1");
    });
    expect(result.current.list.data?.map((p) => p.name)).toEqual(["PET-2"]);
    await waitFor(() => expect(m.callsTo("GET Pet")).toHaveLength(2));
    expect(m.callsTo("GET Pet/PET-1")).toHaveLength(1);
    expect(m.callsTo("pyaarepets.api.pets.get_delete_summary")).toHaveLength(1);
  });

  it("sessionUser reads Frappe's user_id cookie; visitors are null", () => {
    document.cookie = "user_id=asha%40example.com; path=/";
    expect(sessionUser()).toBe("asha@example.com");
    document.cookie = "user_id=Guest; path=/";
    expect(sessionUser()).toBeNull();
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

describe("realtime helpers", () => {
  it("useRealtime calls the latest handler and stops listening on unmount", () => {
    const live = fakeSocket();
    const socketWrapper = ({ children }: { children: ReactNode }) =>
      wrapper({ children: <WithSocket socket={live.socket}>{children}</WithSocket> });
    const first = vi.fn();
    const second = vi.fn();
    const { rerender, unmount } = renderHook(({ fn }) => useRealtime("chat_message", fn), {
      wrapper: socketWrapper,
      initialProps: { fn: first },
    });
    rerender({ fn: second });
    live.push("chat_message", { name: "m1" });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith({ name: "m1" });
    unmount();
    expect(live.count("chat_message")).toBe(0);
  });

  it("useRealtime does nothing without a socket", () => {
    expect(() => renderHook(() => useRealtime("chat_message", vi.fn()), { wrapper })).not.toThrow();
  });

  it("revalidate: false leaves other cached data alone; useLoadDocList fetches without caching", async () => {
    const api = mockFrappe({
      "GET Pet": () => data([]),
      "POST Chat Message": () => data({ name: "m1" }),
      "pyaarepets.api.chat.mark_chat_read": () => ok(null),
      "GET Chat Message": () => data([{ name: "m0" }]),
    });
    const { result } = renderHook(
      () => ({
        pets: useDocList("Pet"),
        send: useDocActions("Chat Message", { revalidate: false }),
        read: usePostMethod("pyaarepets.api.chat.mark_chat_read", { revalidate: false }),
        load: useLoadDocList("Chat Message"),
      }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.pets.data).toBeTruthy());
    await act(async () => {
      await result.current.send.create({ text: "hi" });
      await result.current.read.call({ chat: "C1" });
    });
    expect(await result.current.load({ limit: 30 })).toEqual([{ name: "m0" }]);
    expect(api.callsTo("GET Pet")).toHaveLength(1);
    expect(docListKey("Chat", { limit: 1 })).toBe('doc:Chat?{"limit":1}');
  });
});
