// Chat between a Pet Parent and a business: chats and messages over REST, new messages pushed over Frappe's socket.
import { useFrappeAuth } from "frappe-react-sdk";
import { useDoc, useDocActions, useDocList, usePostMethod } from "@/lib/frappe";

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
export const PAGE_SIZE = 30;
export const MAX_PHOTO_MB = 10;
export const PHOTO_TYPES = "image/jpeg,image/png,image/gif";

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
];
const MESSAGE_FIELDS: (keyof ChatMessage)[] = ["name", "chat", "sender", "text", "image", "creation"];

const M = "pyaarepets.api.chat.";
export const CHAT_METHODS = { start: `${M}start_chat`, markRead: `${M}mark_chat_read` } as const;

/** The other person's name and my unread count, seen from `me`'s side of the chat. */
export function myView(chat: Chat, me: string | null | undefined) {
  const isParent = chat.parent_user === me;
  return {
    title: isParent ? chat.provider_name : chat.parent_name,
    unread: isParent ? chat.parent_unread : chat.provider_unread,
  };
}

export const useChats = (enabled = true) =>
  useDocList<Chat>(
    "Chat",
    { fields: CHAT_FIELDS, orderBy: { field: "last_message_on", order: "desc" }, limit: 100 },
    enabled,
  );
export const useChat = (name?: string) => useDoc<Chat>("Chat", name);
/** The newest `limit` messages, newest first. */
export const useMessages = (chat: string | undefined, limit: number) =>
  useDocList<ChatMessage>(
    "Chat Message",
    { fields: MESSAGE_FIELDS, filters: [["chat", "=", chat ?? ""]], orderBy: { field: "creation", order: "desc" }, limit },
    !!chat,
  );
export const useSendMessage = () => useDocActions<ChatMessage>("Chat Message");
export const useStartChat = () => usePostMethod<string>(CHAT_METHODS.start);
export const useMarkChatRead = () => usePostMethod<null>(CHAT_METHODS.markRead);

/** Unread messages across my chats (the badge on the Chats tab). */
export function useUnreadChats() {
  const { currentUser } = useFrappeAuth();
  const { data } = useChats(!!currentUser);
  return (data ?? []).reduce((total, chat) => total + myView(chat, currentUser).unread, 0);
}
