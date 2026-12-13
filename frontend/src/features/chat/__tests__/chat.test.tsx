import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { AppRoutes } from "@/App";
import { CHAT_EVENT } from "@/features/chat/api";
import { addDays, todayISO } from "@/lib/format";
import { renderWithProviders } from "@/test/render";
import { data, frappeError, ok, PROFILE, signedInParent, signedInProvider } from "@/test/frappe-mock";
import { LISTING } from "@/test/fixtures";
import { WithSocket } from "@/test/hooks";
import { fakeSocket } from "@/test/socket";

const ME = PROFILE.email;
const BIZ = "kunal@example.com";
const TODAY = todayISO();
const YESTERDAY = addDays(TODAY, -1);
const CHAT = {
  name: "CHAT-2026-00001",
  service_provider: LISTING.name,
  provider_name: "Paws & Claws Grooming",
  parent_name: "Asha Patel",
  parent_user: ME,
  provider_user: BIZ,
  last_message: "Sure, is 5 pm ok?",
  last_sender: BIZ,
  last_message_on: `${TODAY} 10:42:00`,
  parent_unread: 2,
  provider_unread: 0,
};
const msg = (name: string, sender: string, text: string | null, creation: string, image: string | null = null) => ({
  name,
  chat: CHAT.name,
  sender,
  text,
  image,
  creation,
});
const MESSAGES = [
  msg("m3", BIZ, "Sure, is 5 pm ok?", `${TODAY} 10:42:00`),
  msg("m2", BIZ, null, `${TODAY} 10:41:00`, "/private/files/slot.png"),
  msg("m1", ME, "Hi, can I book a bath?", `${YESTERDAY} 18:30:00`),
];
const M = "pyaarepets.api.chat.";

afterEach(() => vi.unstubAllGlobals());

describe("Chats list", () => {
  it("shows the other person, last message, time and unread count, with the total on the Chats tab", async () => {
    signedInParent({
      "GET Chat": () =>
        data([CHAT, { ...CHAT, name: "CHAT-2", provider_name: "Happy Paws Vet", last_message: "Thank you!", last_sender: ME, last_message_on: `${YESTERDAY} 09:00:00`, parent_unread: 0 }]),
    });
    renderWithProviders(<AppRoutes />, { route: "/chats" });
    const list = await screen.findByRole("list", { name: "Chats" });
    const [first, second] = within(list).getAllByRole("link");
    expect(first).toHaveAttribute("href", `/chats/${CHAT.name}`);
    expect(first).toHaveTextContent("Paws & Claws Grooming");
    expect(first).toHaveTextContent("Sure, is 5 pm ok?");
    expect(first).toHaveTextContent("10:42 am");
    expect(within(first).getByLabelText("2 unread")).toBeInTheDocument();
    expect(second).toHaveTextContent("You: Thank you!");
    expect(second).toHaveTextContent("Yesterday");
    expect(within(second).queryByLabelText(/unread/)).not.toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Chats/ })[0]).toContainElement(screen.getAllByLabelText("2 unread")[0]);
  });

  it("shows the empty state for a pet parent and for a business", async () => {
    signedInParent();
    const { unmount } = renderWithProviders(<AppRoutes />, { route: "/chats" });
    expect(await screen.findByText("Open a business in Find care and tap Message to start a chat.")).toBeInTheDocument();
    unmount();
    signedInProvider();
    renderWithProviders(<AppRoutes />, { route: "/chats" });
    expect(await screen.findByText("Messages from pet parents will appear here.")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Chats" })[0]).toHaveAttribute("href", "/chats");
  });

  it("asks for browser notifications once", async () => {
    const requestPermission = vi.fn().mockResolvedValue("granted");
    vi.stubGlobal("Notification", Object.assign(vi.fn(), { permission: "default", requestPermission }));
    signedInParent();
    renderWithProviders(<AppRoutes />, { route: "/chats" });
    await userEvent.click(await screen.findByRole("button", { name: "Turn on notifications" }));
    expect(requestPermission).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Turn on notifications" })).not.toBeInTheDocument());
  });
});

describe("Chat", () => {
  function open(handlers = {}, messages = MESSAGES) {
    const api = signedInParent({
      "GET Chat": () => data([CHAT]),
      [`GET Chat/${CHAT.name}`]: () => data(CHAT),
      "GET Chat Message": () => data(messages),
      [`${M}mark_chat_read`]: () => ok(null),
      ...handlers,
    });
    renderWithProviders(<AppRoutes />, { route: `/chats/${CHAT.name}` });
    return api;
  }

  it("shows messages oldest first with day labels, photos and times, and marks the chat read", async () => {
    const api = open();
    expect(await screen.findByRole("heading", { name: "Paws & Claws Grooming" })).toBeInTheDocument();
    const list = screen.getByRole("list", { name: "Messages" });
    expect(list).toHaveTextContent(/Yesterday.*Hi, can I book a bath\?.*6:30 pm.*Today.*10:41 am.*Sure, is 5 pm ok\?.*10:42 am/);
    expect(within(list).getByRole("img", { name: "Photo" })).toHaveAttribute("src", "/private/files/slot.png");
    await waitFor(() => expect(api.callsTo(`${M}mark_chat_read`)[0]?.data).toEqual({ chat: CHAT.name }));
    const query = api.callsTo("GET Chat Message")[0].data;
    expect(JSON.parse(query.filters as string)).toEqual([["chat", "=", CHAT.name]]);
  });

  it("sends with the button or Enter, shows the message straight away and clears the box", async () => {
    const user = userEvent.setup();
    const api = open({ "POST Chat Message": (d: Record<string, unknown>) => data(msg("m4", ME, d.text as string, `${TODAY} 11:00:00`)) });
    const box = await screen.findByRole("textbox", { name: "Message" });
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    await user.type(box, "  Yes, 5 pm works  ");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(box).toHaveValue("");
    await waitFor(() => expect(api.callsTo("POST Chat Message")[0]?.data).toEqual({ chat: CHAT.name, text: "Yes, 5 pm works" }));
    expect(await screen.findByText("Yes, 5 pm works")).toBeInTheDocument();
    await user.type(box, "See you{Enter}");
    await waitFor(() => expect(api.callsTo("POST Chat Message")[1]?.data).toEqual({ chat: CHAT.name, text: "See you" }));
    await user.type(box, "Line one{Shift>}{Enter}{/Shift}two");
    expect(box).toHaveValue("Line one\ntwo");
    expect(api.callsTo("POST Chat Message")).toHaveLength(2);
  });

  it("scrolls to the newest message, also where scrolling returns a Promise", async () => {
    const user = userEvent.setup();
    const scroll = vi.fn().mockResolvedValue(undefined);
    Element.prototype.scrollIntoView = scroll;
    onTestFinished(() => void delete (Element.prototype as Partial<Element>).scrollIntoView);
    open({ "POST Chat Message": (d: Record<string, unknown>) => data(msg("m4", ME, d.text as string, `${TODAY} 11:00:00`)) });
    await screen.findByRole("list", { name: "Messages" });
    await waitFor(() => expect(scroll).toHaveBeenCalledWith({ block: "end" }));
    await user.type(screen.getByRole("textbox", { name: "Message" }), "Next{Enter}");
    expect(await screen.findByText("Next")).toBeInTheDocument();
    await waitFor(() => expect(scroll.mock.calls.length).toBeGreaterThan(1));
  });

  it("keeps the text and shows why when sending fails", async () => {
    const user = userEvent.setup();
    open({ "POST Chat Message": () => frappeError(417, "A message can be up to 2000 characters.") });
    const box = await screen.findByRole("textbox", { name: "Message" });
    await user.type(box, "Hello{Enter}");
    expect(await screen.findByText("A message can be up to 2000 characters.")).toBeInTheDocument();
    expect(box).toHaveValue("Hello");
    expect(within(screen.getByRole("list", { name: "Messages" })).queryByText("Hello")).not.toBeInTheDocument();
  });

  it("uploads a photo privately, then sends it; refuses photos over 10 MB", async () => {
    const user = userEvent.setup();
    const api = open({
      upload_file: () => ok({ name: "F-1", file_url: "/private/files/coat.png" }),
      "POST Chat Message": () => data(msg("m4", ME, null, `${TODAY} 11:00:00`, "/private/files/coat.png")),
    });
    const input = await screen.findByLabelText("Add photo");
    await user.upload(input, new File(["png"], "coat.png", { type: "image/png" }));
    await waitFor(() => expect(api.callsTo("POST Chat Message")[0]?.data).toEqual({ chat: CHAT.name, image: "/private/files/coat.png" }));
    expect(api.callsTo("upload_file")).toHaveLength(1);
    const big = new File(["x"], "big.png", { type: "image/png" });
    Object.defineProperty(big, "size", { value: 11 * 1024 * 1024 });
    await user.upload(input, big);
    expect(await screen.findByText("Photos can be up to 10 MB.")).toBeInTheDocument();
    expect(api.callsTo("upload_file")).toHaveLength(1);
  });

  it("loads earlier messages when there are more", async () => {
    const user = userEvent.setup();
    const page = Array.from({ length: 30 }, (_, i) => msg(`p${i}`, BIZ, `Message ${i}`, `${TODAY} 09:${String(59 - i).padStart(2, "0")}:00`));
    const api = open({}, page);
    await user.click(await screen.findByRole("button", { name: "Load earlier messages" }));
    await waitFor(() => expect(api.callsTo("GET Chat Message").at(-1)?.data.limit).toBe("60"));
    expect(screen.getByText("Message 0")).toBeInTheDocument();
  });

  it("opens from Message on a provider's page", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      "pyaarepets.api.care.get_provider": () => ok(LISTING),
      [`${M}start_chat`]: () => ok(CHAT.name),
      [`GET Chat/${CHAT.name}`]: () => data({ ...CHAT, parent_unread: 0 }),
      "GET Chat Message": () => data([]),
    });
    renderWithProviders(<AppRoutes />, { route: `/care/${LISTING.name}` });
    await user.click(await screen.findByRole("button", { name: "Message" }));
    await waitFor(() => expect(api.callsTo(`${M}start_chat`)[0]?.data).toEqual({ service_provider: LISTING.name }));
    expect(await screen.findByText("No messages yet. Say hello!")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Paws & Claws Grooming" })).toBeInTheDocument();
  });
});

describe("New message alerts", () => {
  const EVENT = { ...msg("m9", BIZ, "Your slot is confirmed", `${TODAY} 12:00:00`), sender_name: "Paws & Claws Grooming" };

  function start(route: string) {
    const live = fakeSocket();
    const api = signedInParent({
      "GET Chat": () => data([CHAT]),
      [`GET Chat/${CHAT.name}`]: () => data({ ...CHAT, parent_unread: 0 }),
      "GET Chat Message": () => data(MESSAGES),
      "pyaarepets.api.pets.get_home": () => ok({ pets: [], reminders: [], records: [] }),
    });
    renderWithProviders(
      <WithSocket socket={live.socket}>
        <AppRoutes />
      </WithSocket>,
      { route },
    );
    return { live, api };
  }

  it("shows a banner that opens the chat and refreshes the chat list", async () => {
    const user = userEvent.setup();
    const { live, api } = start("/chats");
    await screen.findByRole("list", { name: "Chats" });
    await waitFor(() => expect(live.count(CHAT_EVENT)).toBe(1));
    const before = api.callsTo("GET Chat").length;
    act(() => live.push(CHAT_EVENT, EVENT));
    const banner = await screen.findByRole("button", { name: /New message from Paws & Claws Grooming/ });
    expect(banner).toHaveTextContent("Your slot is confirmed");
    await waitFor(() => expect(api.callsTo("GET Chat").length).toBeGreaterThan(before));
    await user.click(banner);
    expect(await screen.findByRole("list", { name: "Messages" })).toBeInTheDocument();
  });

  it("stays quiet for my own messages and for the chat that is open", async () => {
    const { live } = start(`/chats/${CHAT.name}`);
    await screen.findByRole("list", { name: "Messages" });
    await waitFor(() => expect(live.count(CHAT_EVENT)).toBe(1));
    act(() => live.push(CHAT_EVENT, EVENT));
    act(() => live.push(CHAT_EVENT, { ...EVENT, chat: "CHAT-2", sender: ME }));
    expect(screen.queryByRole("button", { name: /New message from/ })).not.toBeInTheDocument();
  });

  it("shows a system notification without the message text while the tab is hidden", async () => {
    const notification = vi.fn();
    vi.stubGlobal("Notification", Object.assign(notification, { permission: "granted" }));
    vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    const { live } = start("/chats");
    await screen.findByRole("list", { name: "Chats" });
    await waitFor(() => expect(live.count(CHAT_EVENT)).toBe(1));
    act(() => live.push(CHAT_EVENT, EVENT));
    expect(notification).toHaveBeenCalledWith("New message from Paws & Claws Grooming", { tag: CHAT.name });
  });
});
