import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Button, CountBadge, EmptyState, Loading } from "@/components/ui";
import { myView, useChats, useSavePush, type Chat } from "@/features/chat/api";
import { InboxLayout } from "@/features/inbox/components/InboxLayout";
import { useAccount } from "@/features/profile/api";
import { cx } from "@/lib/cx";
import { chatTime } from "@/lib/format";
import { isBusinessView } from "@/lib/account";
import { sessionUser } from "@/lib/frappe";

/** Inbox, Chats tab: all my chats, latest first: other person, last message, time and unread count. */
export default function ChatsPage() {
  const { pathname } = useLocation();
  const currentUser = sessionUser();
  const { data, error } = useChats();
  const { data: account } = useAccount(true);

  return (
    <InboxLayout tab="chats" business={!!account && isBusinessView(account, pathname)}>
      <NotificationPrompt />
      <ErrorAlert error={error} />
      {!data && !error && <Loading />}
      {data && !data.length && (
        <EmptyState icon="chat" title="No chats yet">
          {account?.is_pet_parent
            ? "Open a business in Find care and tap Message to start a chat."
            : "Messages from pet parents will appear here."}
        </EmptyState>
      )}
      {!!data?.length && (
        <ul
          aria-label="Chats"
          className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-card"
        >
          {data.map((chat) => (
            <ChatRow key={chat.name} chat={chat} me={currentUser} />
          ))}
        </ul>
      )}
    </InboxLayout>
  );
}

function ChatRow({ chat, me }: { chat: Chat; me: string | null | undefined }) {
  const { title, unread } = myView(chat, me);
  const preview = chat.last_message
    ? `${chat.last_sender === me ? "You: " : ""}${chat.last_message}`
    : "No messages yet";
  return (
    <li className="[contain-intrinsic-size:auto_4.5rem] [content-visibility:auto]">
      <Link to={`/chats/${chat.name}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-sunken">
        <Avatar name={title} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className={cx("truncate", unread ? "font-bold" : "font-semibold")}>{title}</span>
            <span className={cx("shrink-0 text-xs", unread ? "font-semibold text-brand-text" : "text-ink-muted")}>
              {chatTime(chat.last_message_on)}
            </span>
          </span>
          <span className="mt-0.5 flex items-center justify-between gap-2">
            <span className={cx("truncate text-sm", unread ? "text-ink" : "text-ink-muted")}>{preview}</span>
            <CountBadge count={unread} label="unread" />
          </span>
        </span>
      </Link>
    </li>
  );
}

/** Round initial for a person or business. */
function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-tint text-lg font-bold text-brand-text"
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

/** Asks once for browser notifications, so new messages show up even when the tab is in the background. */
function NotificationPrompt() {
  const supported = typeof window !== "undefined" && "Notification" in window;
  const [permission, setPermission] = useState(supported ? Notification.permission : "denied");
  const savePush = useSavePush();
  if (permission !== "default") return null;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-card px-4 py-3">
      <p className="min-w-0 flex-1 text-sm">Get notified when a new message arrives.</p>
      <Button
        variant="secondary"
        className="h-10 px-4 text-sm"
        onClick={async () => {
          const answer = await Notification.requestPermission();
          setPermission(answer);
          if (answer === "granted") await savePush();
        }}
      >
        Turn on notifications
      </Button>
    </div>
  );
}
