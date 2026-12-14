// Chat between a Pet Parent and a business: chats and messages over REST, new messages pushed over Frappe's socket.
// New, sent and read messages update the cached lists in place, so they cost no extra request.
import { useMemo } from "react";
import { useFrappeAuth, useSWRConfig } from "frappe-react-sdk";
import { docListKey, useDoc, useDocActions, useDocList, useLoadDocList, usePostMethod } from "@/lib/frappe";

export type Chat = {
  name: string;
  service_provider: string;
  provider_name: string;
  parent_name: string;
  parent_user: string;
  provider_user: string;
  last_message: string | null;
  last_sender: string | null;
  last_message_on: string | null;
  parent_unread: number;
  provider_unread: number;
  /** Set when either side reports the chat; only an admin can unblock it. */
  blocked: 0 | 1;
  blocked_by: string | null;
};

export type ChatMessage = {
  name: string;
  chat: string;
  sender: string;
  text: string | null;
  image: string | null;
  creation: string;
};

/** What the server pushes to both participants when a message is sent. */
export type ChatEvent = ChatMessage & { sender_name: string };

export const CHAT_EVENT = "chat_message";
export const PAGE_SIZE = 20;
export const MAX_PHOTO_MB = 5;
export const PHOTO_TYPES = "image/jpeg,image/png,image/gif";
export const REPORT_REASONS = ["Spam", "Abusive or rude", "Fraud or scam", "Other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

const CHAT_FIELDS: (keyof Chat)[] = [
  "name",
  "service_provider",
  "provider_name",
  "parent_name",
  "parent_user",
  "provider_user",
  "last_message",
  "last_sender",
  "last_message_on",
  "parent_unread",
  "provider_unread",
  "blocked",
  "blocked_by",
];
const MESSAGE_FIELDS: (keyof ChatMessage)[] = ["name", "chat", "sender", "text", "image", "creation"];

const CHATS_ARGS = {
  fields: CHAT_FIELDS,
  orderBy: { field: "last_message_on" as const, order: "desc" as const },
  limit: 100,
};
/** The newest page of a chat's messages, newest first; `before` gives the page before that time. */
const messagesArgs = (chat: string, before?: string) => ({
  fields: MESSAGE_FIELDS,
  filters: before
    ? [["chat", "=", chat] as ["chat", "=", string], ["creation", "<", before] as ["creation", "<", string]]
    : [["chat", "=", chat] as ["chat", "=", string]],
  orderBy: { field: "creation" as const, order: "desc" as const },
  limit: PAGE_SIZE,
});

const M = "pyaarepets.api.chat.";
export const CHAT_METHODS = { start: `${M}start_chat`, markRead: `${M}mark_chat_read`, report: `${M}report_chat` } as const;

const isParent = (chat: Chat, me: string | null | undefined) => chat.parent_user === me;
const unreadField = (chat: Chat, me: string | null | undefined) =>
  isParent(chat, me) ? "parent_unread" : "provider_unread";

/** The other person's name and my unread count, seen from `me`'s side of the chat. */
export function myView(chat: Chat, me: string | null | undefined) {
  return { title: isParent(chat, me) ? chat.provider_name : chat.parent_name, unread: chat[unreadField(chat, me)] };
}

export const useChats = (enabled = true) => useDocList<Chat>("Chat", CHATS_ARGS, enabled);
export const useChat = (name?: string) => useDoc<Chat>("Chat", name);
export const useMessages = (chat: string) => useDocList<ChatMessage>("Chat Message", messagesArgs(chat), !!chat);
/** Loads the page of messages sent before `before`. */
export function useLoadOlderMessages() {
  const load = useLoadDocList<ChatMessage>("Chat Message");
  return (chat: string, before: string) => load(messagesArgs(chat, before));
}
export const useSendMessage = () => useDocActions<ChatMessage>("Chat Message", { revalidate: false });
export const useStartChat = () => usePostMethod<string>(CHAT_METHODS.start);
export const useMarkChatRead = () => usePostMethod<null>(CHAT_METHODS.markRead, { revalidate: false });
export const useReportChat = () => usePostMethod<null>(CHAT_METHODS.report, { revalidate: false });

/** Unread messages across my chats (the badge on the Chats tab). */
export function useUnreadChats() {
  const { currentUser } = useFrappeAuth();
  const { data } = useChats(!!currentUser);
  return (data ?? []).reduce((total, chat) => total + myView(chat, currentUser).unread, 0);
}

/** Put a sent or received message into the cached chat and list, clear my unread count or block a chat, without refetching. */
export function useChatCache() {
  const { mutate, cache } = useSWRConfig();
  const { currentUser: me } = useFrappeAuth();
  return useMemo(() => {
    const chatsKey = docListKey("Chat", CHATS_ARGS);
    const updateChats = (update: (chats: Chat[]) => Chat[]) =>
      void mutate(chatsKey, (chats?: Chat[]) => chats && update(chats), { revalidate: false });
    return {
      addMessage(message: ChatMessage) {
        const { name, chat, sender, text, image, creation } = message;
        const saved = { name, chat, sender, text, image, creation };
        void mutate(
          docListKey("Chat Message", messagesArgs(chat)),
          (list?: ChatMessage[]) => (list && !list.some((m) => m.name === name) ? [saved, ...list] : list),
          { revalidate: false },
        );
        const chats = (cache.get(chatsKey)?.data as Chat[] | undefined) ?? [];
        const known = chats.find((c) => c.name === chat);
        if (!known) return void mutate(chatsKey); // a new chat: load the list once
        if (known.last_message_on && known.last_message_on >= creation) return; // already counted
        const field = unreadField(known, me);
        const updated = {
          ...known,
          last_message: text ?? "Photo",
          last_sender: sender,
          last_message_on: creation,
          [field]: sender === me ? known[field] : known[field] + 1,
        };
        updateChats((list) => [updated, ...list.filter((c) => c.name !== chat)]);
      },
      setRead(chat: string) {
        updateChats((list) => list.map((c) => (c.name === chat ? { ...c, [unreadField(c, me)]: 0 } : c)));
      },
      setBlocked(chat: string) {
        updateChats((list) => list.map((c) => (c.name === chat ? { ...c, blocked: 1 as const, blocked_by: me ?? null } : c)));
      },
      /** Reload the list, e.g. after a send was refused because the other side blocked the chat. */
      reload: () => void mutate(chatsKey),
    };
  }, [mutate, cache, me]);
}
