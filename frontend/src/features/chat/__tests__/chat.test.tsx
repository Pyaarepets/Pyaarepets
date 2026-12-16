import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { AppRoutes } from "@/App";
import { CHAT_EVENT, READ_EVENT } from "@/features/chat/api";
import { addDays, todayISO } from "@/lib/format";
import { renderWithProviders } from "@/test/render";
import { data, frappeError, ok, PROFILE, signedInParent, signedInProvider } from "@/test/frappe-mock";
import { LISTING } from "@/test/fixtures";
import { WithSocket } from "@/test/hooks";
import { fakePushBrowser, SUBSCRIPTION } from "@/test/push";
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
  parent_last_read_on: null as string | null,
  provider_last_read_on: null as string | null,
  blocked: 0,
  blocked_by: null,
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
    expect(screen.getAllByRole("link", { name: "Inbox 2 unread" })[0]).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Chats 2 unread" })).toHaveAttribute("aria-current", "page");
  });

  it("shows the empty state for a pet parent and for a business", async () => {
    signedInParent();
    const { unmount } = renderWithProviders(<AppRoutes />, { route: "/chats" });
    expect(await screen.findByText("Open a business in Find care and tap Message to start a chat.")).toBeInTheDocument();
    unmount();
    signedInProvider();
    renderWithProviders(<AppRoutes />, { route: "/chats" });
    expect(await screen.findByText("Messages from pet parents will appear here.")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Inbox" })[0]).toHaveAttribute("href", "/chats");
    expect(screen.getByRole("link", { name: "Enquiries" })).toHaveAttribute("href", "/business/enquiries");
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

  it("opens at the newest message and follows my new ones", async () => {
    const user = userEvent.setup();
    const height = vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(900);
    onTestFinished(() => height.mockRestore());
    open({ "POST Chat Message": (d: Record<string, unknown>) => data(msg("m4", ME, d.text as string, `${TODAY} 11:00:00`)) });
    const scroller = await screen.findByTestId("messages-scroller");
    await waitFor(() => expect(scroller.scrollTop).toBe(900));
    scroller.scrollTop = 0; // reading history
    height.mockReturnValue(1000);
    await user.type(screen.getByRole("textbox", { name: "Message" }), "Next{Enter}");
    expect(await screen.findByText("Next")).toBeInTheDocument();
    await waitFor(() => expect(scroller.scrollTop).toBe(1000));
  });

  it("stays at the bottom when sizes change (photos loading, keyboard opening)", async () => {
    let resized = () => {};
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(fn: () => void) {
          resized = fn;
        }
        observe() {}
        disconnect() {}
      },
    );
    const height = vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(900);
    onTestFinished(() => height.mockRestore());
    open();
    const scroller = await screen.findByTestId("messages-scroller");
    await waitFor(() => expect(scroller.scrollTop).toBe(900));
    height.mockReturnValue(1200);
    act(() => resized());
    expect(scroller.scrollTop).toBe(1200);
  });

  it("on phones, Enter adds a line and only the Send button sends", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q === "(pointer: coarse)" }));
    const api = open({ "POST Chat Message": (d: Record<string, unknown>) => data(msg("m4", ME, d.text as string, `${TODAY} 11:00:00`)) });
    const box = await screen.findByRole("textbox", { name: "Message" });
    await user.type(box, "One{Enter}Two");
    expect(box).toHaveValue("One\nTwo");
    expect(api.callsTo("POST Chat Message")).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(api.callsTo("POST Chat Message")[0]?.data).toEqual({ chat: CHAT.name, text: "One\nTwo" }));
  });

  it("opening and sending cost one request each: nothing else is refetched", async () => {
    const user = userEvent.setup();
    const api = open({ "POST Chat Message": (d: Record<string, unknown>) => data(msg("m4", ME, d.text as string, `${TODAY} 11:00:00`)) });
    await waitFor(() => expect(api.callsTo(`${M}mark_chat_read`)).toHaveLength(1));
    await user.type(await screen.findByRole("textbox", { name: "Message" }), "Quick one{Enter}");
    expect(await screen.findByText("Quick one")).toBeInTheDocument();
    expect(api.callsTo(`GET Chat/${CHAT.name}`)).toHaveLength(0); // taken from the Chats list
    for (const call of ["GET Chat", "GET Chat Message", "pyaarepets.api.profile.get_account"]) {
      expect(api.callsTo(call), call).toHaveLength(1);
    }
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

  it("uploads a photo privately, then sends it; refuses photos over 5 MB", async () => {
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
    Object.defineProperty(big, "size", { value: 6 * 1024 * 1024 });
    await user.upload(input, big);
    expect(await screen.findByText("Photos can be up to 5 MB.")).toBeInTheDocument();
    expect(api.callsTo("upload_file")).toHaveLength(1);
  });

  it("loads only the earlier page, before the oldest message shown, until there are no more", async () => {
    const user = userEvent.setup();
    const page = Array.from({ length: 20 }, (_, i) => msg(`p${i}`, BIZ, `Message ${i}`, `${TODAY} 09:${String(59 - i).padStart(2, "0")}:00`));
    const earlier = [msg("e1", ME, "Earlier one", `${YESTERDAY} 08:00:00`)];
    const api = open({
      "GET Chat Message": (d: Record<string, unknown>) => data(String(d.filters).includes("creation") ? earlier : page),
    });
    await user.click(await screen.findByRole("button", { name: "Load earlier messages" }));
    expect(await screen.findByText("Earlier one")).toBeInTheDocument();
    const query = api.callsTo("GET Chat Message").at(-1)!.data;
    expect(JSON.parse(query.filters as string)).toEqual([["chat", "=", CHAT.name], ["creation", "<", `${TODAY} 09:40:00`]]);
    expect(query.limit).toBe("20");
    expect(screen.getByText("Message 19")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Load earlier messages" })).not.toBeInTheDocument();
    expect(api.callsTo("GET Chat Message")).toHaveLength(2);
  });

  it("reports and blocks the chat from the ⋯ menu: the message box closes at once", async () => {
    const user = userEvent.setup();
    const api = open({ [`${M}report_chat`]: () => ok(null) });
    await user.click(await screen.findByRole("button", { name: "More actions" }));
    await user.click(screen.getByRole("menuitem", { name: "Report and block" }));
    const sheet = screen.getByRole("dialog", { name: "Report and block Paws & Claws Grooming?" });
    expect(sheet).toHaveTextContent("Neither of you will be able to send messages in this chat.");
    await user.click(within(sheet).getByRole("radio", { name: "Abusive or rude" }));
    await user.type(within(sheet).getByLabelText("What happened? (optional)"), " Rude replies ");
    await user.click(within(sheet).getByRole("button", { name: "Report and block" }));
    await waitFor(() =>
      expect(api.callsTo(`${M}report_chat`)[0]?.data).toEqual({ chat: CHAT.name, reason: "Abusive or rude", note: "Rude replies" }),
    );
    expect(await screen.findByText("You blocked this chat. Our team will review your report.")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Message" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "More actions" })).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.callsTo("GET Chat")).toHaveLength(1);
  });

  it("shows the other side that the chat is no longer available", async () => {
    open({ "GET Chat": () => data([{ ...CHAT, blocked: 1, blocked_by: BIZ }]) });
    expect(await screen.findByText("This chat is no longer available.")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Message" })).not.toBeInTheDocument();
    expect(screen.getByText("Hi, can I book a bath?")).toBeInTheDocument();
  });

  it("closes the message box when a send is refused because the other side blocked the chat", async () => {
    const user = userEvent.setup();
    let blocked = false;
    const api = open({
      "GET Chat": () => data([{ ...CHAT, blocked: blocked ? 1 : 0, blocked_by: blocked ? BIZ : null }]),
      "POST Chat Message": () => ((blocked = true), frappeError(403, "This chat is no longer available.")),
    });
    await user.type(await screen.findByRole("textbox", { name: "Message" }), "Hello?{Enter}");
    expect(await screen.findAllByText("This chat is no longer available.")).not.toHaveLength(0);
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "Message" })).not.toBeInTheDocument());
    expect(api.callsTo("GET Chat")).toHaveLength(2);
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

  function start(route: string, chats = [{ ...CHAT, parent_unread: 0 }], messages = [EVENT, ...MESSAGES]) {
    const live = fakeSocket();
    const api = signedInParent({
      "GET Chat": () => data(chats),
      "GET Chat Message": () => data(messages),
      [`${M}mark_chat_read`]: () => ok(null),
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

  it("shows a banner that opens the chat, and updates the list and badge without a request", async () => {
    const user = userEvent.setup();
    const { live, api } = start("/chats");
    const list = await screen.findByRole("list", { name: "Chats" });
    await waitFor(() => expect(live.count(CHAT_EVENT)).toBe(1));
    act(() => live.push(CHAT_EVENT, EVENT));
    const banner = await screen.findByRole("button", { name: /New message from Paws & Claws Grooming/ });
    expect(banner).toHaveTextContent("Your slot is confirmed");
    expect(within(list).getByRole("link")).toHaveTextContent("Your slot is confirmed");
    expect(within(list).getByLabelText("1 unread")).toBeInTheDocument();
    expect(api.callsTo("GET Chat")).toHaveLength(1);
    await user.click(banner);
    expect(await screen.findByText("Your slot is confirmed", { selector: "p" })).toBeInTheDocument();
  });

  it("loads the list once when a message starts a chat it doesn't have yet", async () => {
    const { live, api } = start("/chats");
    await screen.findByRole("list", { name: "Chats" });
    await waitFor(() => expect(live.count(CHAT_EVENT)).toBe(1));
    act(() => live.push(CHAT_EVENT, { ...EVENT, chat: "CHAT-NEW" }));
    await waitFor(() => expect(api.callsTo("GET Chat")).toHaveLength(2));
  });

  it("stays quiet for my own messages and for the chat that is open", async () => {
    const { live } = start(`/chats/${CHAT.name}`);
    await screen.findByRole("list", { name: "Messages" });
    await waitFor(() => expect(live.count(CHAT_EVENT)).toBe(1));
    act(() => live.push(CHAT_EVENT, EVENT));
    act(() => live.push(CHAT_EVENT, { ...EVENT, chat: "CHAT-2", sender: ME }));
    expect(screen.queryByRole("button", { name: /New message from/ })).not.toBeInTheDocument();
  });

  it("ticks my messages: ✓ sent, then ✓✓ as soon as the other person reads them, without a request", async () => {
    const { live, api } = start(`/chats/${CHAT.name}`, [
      { ...CHAT, parent_unread: 0, provider_last_read_on: `${YESTERDAY} 19:00:00` },
    ], [msg("m4", ME, "Is 6 pm possible?", `${TODAY} 10:50:00`), ...MESSAGES]);
    await screen.findByRole("list", { name: "Messages" });
    const bubble = (text: string) => screen.getByText(text).parentElement!;
    expect(within(bubble("Hi, can I book a bath?")).getByRole("img", { name: "Read" })).toBeInTheDocument();
    expect(within(bubble("Is 6 pm possible?")).getByRole("img", { name: "Sent" })).toBeInTheDocument();
    expect(within(bubble("Sure, is 5 pm ok?")).queryByRole("img")).not.toBeInTheDocument();
    await waitFor(() => expect(live.count(READ_EVENT)).toBe(1));
    act(() => live.push(READ_EVENT, { chat: CHAT.name, reader: BIZ, read_on: `${TODAY} 10:55:00` }));
    expect(within(bubble("Is 6 pm possible?")).getByRole("img", { name: "Read" })).toBeInTheDocument();
    expect(api.callsTo("GET Chat")).toHaveLength(1);
  });
});

describe("Phone alerts (Web Push)", () => {
  const saved = (api: ReturnType<typeof signedInParent>) => api.callsTo("POST Push Subscription");

  it("saves this browser's subscription once a tab session when notifications are allowed", async () => {
    const push = fakePushBrowser();
    const api = signedInParent({ "POST Push Subscription": (d: Record<string, unknown>) => data({ name: "PS-1", ...d }) });
    const { unmount } = renderWithProviders(<AppRoutes />, { route: "/chats" });
    await waitFor(() => expect(saved(api)[0]?.data).toEqual(SUBSCRIPTION));
    const [options] = push.subscribe.mock.calls[0] as unknown as [PushSubscriptionOptionsInit];
    expect(options.userVisibleOnly).toBe(true);
    expect((options.applicationServerKey as Uint8Array).length).toBe(65);
    unmount();
    renderWithProviders(<AppRoutes />, { route: "/chats" });
    expect(await screen.findByText("Open a business in Find care and tap Message to start a chat.")).toBeInTheDocument();
    expect(saved(api)).toHaveLength(1);
  });

  it("subscribes right after notifications are turned on, and not before", async () => {
    const push = fakePushBrowser({ permission: "default" });
    const api = signedInParent({ "POST Push Subscription": (d: Record<string, unknown>) => data({ name: "PS-1", ...d }) });
    renderWithProviders(<AppRoutes />, { route: "/chats" });
    await userEvent.click(await screen.findByRole("button", { name: "Turn on notifications" }));
    expect(push.requestPermission).toHaveBeenCalled();
    await waitFor(() => expect(saved(api)).toHaveLength(1));
    expect(push.subscribe).toHaveBeenCalledTimes(1);
  });
});
