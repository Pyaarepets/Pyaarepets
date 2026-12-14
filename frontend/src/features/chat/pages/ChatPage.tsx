import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useParams } from "react-router-dom";
import { useFrappeAuth } from "frappe-react-sdk";
import { TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Sheet } from "@/components/Sheet";
import { Button, ChipGroup, FileButton, Loading, MoreMenu, Note, TextAreaField } from "@/components/ui";
import {
  MAX_PHOTO_MB,
  PAGE_SIZE,
  PHOTO_TYPES,
  REPORT_REASONS,
  myView,
  useChat,
  useChatCache,
  useChats,
  useLoadOlderMessages,
  useMarkChatRead,
  useMessages,
  useReportChat,
  useSendMessage,
  type ChatMessage,
  type ReportReason,
} from "@/features/chat/api";
import { cx } from "@/lib/cx";
import { dayLabel, formatClock } from "@/lib/format";
import { useUpload } from "@/lib/frappe";
import { shrinkPhoto } from "@/lib/image";
import { usePageTitle } from "@/lib/usePageTitle";

/** A message on its way to the server. */
type Pending = { key: string; text?: string; image?: string };
type Shown = Partial<ChatMessage> & { key: string; sending?: boolean };

const MAX_TEXT = 2000;
/** Within this many pixels of the bottom counts as "at the bottom" (new messages then scroll into view). */
const NEAR_BOTTOM = 80;

/** One conversation, full screen: messages oldest to newest, earlier pages on demand, text and photo sending. */
export default function ChatPage() {
  const { chat: id = "" } = useParams();
  const { currentUser } = useFrappeAuth();
  // The chat usually comes from the cached Chats list (already loaded for the tab badge).
  const { data: chats } = useChats();
  const listed = chats?.find((c) => c.name === id);
  const { data: doc, error } = useChat(chats && !listed ? id : undefined);
  const chat = listed ?? doc;
  const { data: latest, error: listError } = useMessages(id);
  const [older, setOlder] = useState<ChatMessage[]>([]);
  const [olderDone, setOlderDone] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [pending, setPending] = useState<Pending[]>([]);
  const [reporting, setReporting] = useState(false);
  const loadOlder = useLoadOlderMessages();
  const cache = useChatCache();
  const { call: markRead } = useMarkChatRead();
  const view = chat ? myView(chat, currentUser) : null;
  usePageTitle(view?.title ?? "Chat");

  // Clear the badge at once; the server catches up (a failed call is corrected by the next list load).
  useEffect(() => {
    if (!view?.unread) return;
    cache.setRead(id);
    markRead({ chat: id }).catch(() => undefined);
  }, [id, view?.unread, markRead, cache]);

  const seen = new Set<string>();
  const messages: Shown[] = [...(latest ?? []), ...older]
    .filter((m) => !seen.has(m.name) && seen.add(m.name))
    .reverse()
    .map((m) => ({ ...m, key: m.name }));
  const shown: Shown[] = [...messages, ...pending.map((p) => ({ ...p, sending: true }))];
  const canLoadOlder = !olderDone && (older.length > 0 || (latest?.length ?? 0) >= PAGE_SIZE);

  // Scrolling: stay at the bottom for new messages (unless reading history), keep the place when earlier ones load.
  const scroller = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const heightBeforeOlder = useRef<number | null>(null);
  const newest = shown.at(-1);
  const newestMine = !!newest && (newest.sending || newest.sender === currentUser);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && (atBottom.current || newestMine)) el.scrollTop = el.scrollHeight;
  }, [newest?.key, newestMine]);
  // Photos loading or the keyboard opening change sizes: stay pinned to the bottom if we were there.
  const ready = !!chat && !!latest;
  useEffect(() => {
    const el = scroller.current;
    if (!ready || !el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (atBottom.current) el.scrollTop = el.scrollHeight;
    });
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, [ready]);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && heightBeforeOlder.current !== null) el.scrollTop += el.scrollHeight - heightBeforeOlder.current;
    heightBeforeOlder.current = null;
  }, [older]);

  async function showOlder() {
    const oldest = messages[0]?.creation;
    if (!oldest) return;
    setLoadingOlder(true);
    try {
      const page = await loadOlder(id, oldest);
      heightBeforeOlder.current = scroller.current?.scrollHeight ?? null;
      setOlder((list) => [...list, ...page]);
      if (page.length < PAGE_SIZE) setOlderDone(true);
    } finally {
      setLoadingOlder(false);
    }
  }

  if (error) return <ErrorAlert error={error} />;
  if (!chat || !latest) return <Loading />;
  return (
    <div className="flex h-dvh flex-col">
      <TopBar
        title={view?.title ?? ""}
        back="/chats"
        action={
          !chat.blocked && (
            <MoreMenu items={[{ label: "Report and block", icon: "alert", danger: true, onSelect: () => setReporting(true) }]} />
          )
        }
      />
      <div
        ref={scroller}
        data-testid="messages-scroller"
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM;
        }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <div className="mx-auto flex min-h-full max-w-4xl flex-col px-4 pb-3 sm:px-6">
          <ErrorAlert error={listError} />
          {canLoadOlder && (
            <Button variant="ghost" className="mx-auto my-2 h-9 text-sm" loading={loadingOlder} onClick={showOlder}>
              Load earlier messages
            </Button>
          )}
          {!shown.length && <p className="m-auto py-10 text-center text-sm text-ink-muted">No messages yet. Say hello!</p>}
          <ol aria-label="Messages" className="mt-auto flex flex-col gap-1.5">
            {shown.map((m, i) => {
              const day = m.creation ? dayLabel(m.creation) : "";
              const previous = shown[i - 1]?.creation;
              const newDay = day && day !== (previous ? dayLabel(previous) : "");
              return (
                <li key={m.key} className="flex flex-col">
                  {newDay && (
                    <p className="my-2 self-center rounded-full bg-sunken px-3 py-1 text-xs font-semibold text-ink-muted">{day}</p>
                  )}
                  <Bubble
                    message={m}
                    mine={m.sending || m.sender === currentUser}
                    read={!!view?.otherReadOn && !!m.creation && m.creation <= view.otherReadOn}
                  />
                </li>
              );
            })}
          </ol>
        </div>
      </div>
      {chat.blocked ? (
        <div className="border-t border-line bg-page pb-[env(safe-area-inset-bottom)]">
          <div className="mx-auto max-w-4xl px-4 py-3 sm:px-6">
            <Note icon="lock">
              {chat.blocked_by === currentUser
                ? "You blocked this chat. Our team will review your report."
                : "This chat is no longer available."}
            </Note>
          </div>
        </div>
      ) : (
        <Composer chat={chat.name} onPending={setPending} onSent={cache.addMessage} onFailed={cache.reload} />
      )}
      <ReportSheet
        open={reporting}
        chat={chat.name}
        name={view?.title ?? ""}
        onClose={() => setReporting(false)}
        onReported={() => (setReporting(false), cache.setBlocked(chat.name))}
      />
    </div>
  );
}

function Bubble({ message, mine, read }: { message: Shown; mine: boolean | undefined; read: boolean }) {
  return (
    <div
      className={cx(
        "max-w-[80%] rounded-2xl px-3.5 py-2 text-[15px] shadow-sm",
        mine ? "self-end rounded-br-md bg-brand-tint text-ink" : "self-start rounded-bl-md border border-line bg-card",
        message.sending && "opacity-70",
      )}
    >
      {message.image && (
        <a href={message.image} target="_blank" rel="noreferrer" className="-mx-1.5 mb-1 block">
          <img
            src={message.image}
            alt="Photo"
            loading="lazy"
            decoding="async"
            className="h-48 w-64 max-w-full rounded-xl bg-sunken object-cover"
          />
        </a>
      )}
      {message.text && <p className="whitespace-pre-wrap break-words">{message.text}</p>}
      <p className="mt-0.5 flex items-center justify-end gap-1 text-[11px] text-ink-muted">
        {message.sending ? "Sending…" : message.creation && formatClock(message.creation)}
        {mine && !message.sending && (
          <Icon
            name={read ? "checks" : "check"}
            label={read ? "Read" : "Sent"}
            className={cx("h-4 w-4", read ? "text-brand" : "text-ink-muted")}
          />
        )}
      </p>
    </div>
  );
}

/** Report and block: the chat closes for both sides at once; only an admin can reopen it. */
function ReportSheet({
  open,
  chat,
  name,
  onClose,
  onReported,
}: {
  open: boolean;
  chat: string;
  name: string;
  onClose: () => void;
  onReported: () => void;
}) {
  const report = useReportChat();
  const [reason, setReason] = useState<ReportReason>(REPORT_REASONS[0]);
  const [note, setNote] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      await report.call({ chat, reason, note: note.trim() });
      onReported();
    } catch {
      // shown by ErrorAlert
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={`Report and block ${name}?`}>
      <form noValidate onSubmit={submit} className="space-y-4">
        <p className="text-sm text-ink-muted">
          Neither of you will be able to send messages in this chat. Our team will review your report.
        </p>
        <ChipGroup label="Reason" options={REPORT_REASONS} value={reason} onChange={setReason} />
        <TextAreaField
          label="What happened? (optional)"
          rows={3}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <ErrorAlert error={report.error} />
        <div className="flex gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" className="flex-1" loading={report.loading}>
            Report and block
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

/** Phones: Enter adds a line and the Send button sends. Keyboards: Enter sends, Shift+Enter adds a line. */
const isTouch = () => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;

function Composer({
  chat,
  onPending,
  onSent,
  onFailed,
}: {
  chat: string;
  onPending: (update: (list: Pending[]) => Pending[]) => void;
  onSent: (message: ChatMessage) => void;
  onFailed: () => void;
}) {
  const { create } = useSendMessage();
  const { upload } = useUpload();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<unknown>(null);
  const touch = isTouch();

  async function send(message: Omit<Pending, "key">, work: () => Promise<ChatMessage>) {
    const key = `pending-${Date.now()}-${Math.random()}`;
    setError(null);
    onPending((list) => [...list, { ...message, key }]);
    try {
      onSent(await work());
      return true;
    } catch (e) {
      setError(e);
      onFailed();
      return false;
    } finally {
      onPending((list) => list.filter((m) => m.key !== key));
    }
  }

  async function sendText(e?: FormEvent) {
    e?.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    if (!(await send({ text }, () => create({ chat, text })))) setDraft(text);
  }

  async function sendPhoto(file: File) {
    const photo = await shrinkPhoto(file);
    if (photo.size > MAX_PHOTO_MB * 1024 * 1024) return setError(`Photos can be up to ${MAX_PHOTO_MB} MB.`);
    const preview = URL.createObjectURL?.(photo);
    await send({ image: preview }, async () => {
      const { file_url } = await upload(photo, { isPrivate: true });
      return create({ chat, image: file_url });
    });
    if (preview) URL.revokeObjectURL(preview);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !touch && !e.nativeEvent.isComposing) void sendText(e);
  }

  return (
    <div className="border-t border-line bg-page pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-4xl px-4 py-3 sm:px-6">
        {!!error && (
          <div className="mb-2">
            <ErrorAlert error={error} />
          </div>
        )}
        <form onSubmit={sendText} className="flex items-end gap-2">
          <FileButton
            label="Add photo"
            accept={PHOTO_TYPES}
            onFile={sendPhoto}
            className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-ink-muted hover:bg-sunken"
          >
            <Icon name="image" className="h-6 w-6" />
          </FileButton>
          <textarea
            aria-label="Message"
            placeholder="Type a message"
            rows={1}
            maxLength={MAX_TEXT}
            value={draft}
            enterKeyHint={touch ? "enter" : "send"}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-line bg-card px-4 py-2.5 text-base [field-sizing:content] focus:border-brand focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Send"
            disabled={!draft.trim()}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand text-brand-on transition hover:bg-brand-deep disabled:opacity-50"
          >
            <Icon name="send" className="h-5 w-5" />
          </button>
        </form>
      </div>
    </div>
  );
}
