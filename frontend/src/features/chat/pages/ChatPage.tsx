import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useParams } from "react-router-dom";
import { useFrappeAuth } from "frappe-react-sdk";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Button, FileButton, Loading } from "@/components/ui";
import {
  MAX_PHOTO_MB,
  PAGE_SIZE,
  PHOTO_TYPES,
  myView,
  useChat,
  useMarkChatRead,
  useMessages,
  useSendMessage,
  type ChatMessage,
} from "@/features/chat/api";
import { cx } from "@/lib/cx";
import { dayLabel, formatClock } from "@/lib/format";
import { useUpload } from "@/lib/frappe";
import { usePageTitle } from "@/lib/usePageTitle";

/** A message shown before the server has it (`sending`), or one just sent that the list hasn't caught up with. */
type Local = Partial<ChatMessage> & { key: string; sending?: boolean };

const MAX_TEXT = 2000;

/** One conversation: messages oldest to newest, earlier ones on demand, text and photo sending. */
export default function ChatPage() {
  const { chat: id } = useParams();
  const { currentUser } = useFrappeAuth();
  const { data: chat, error } = useChat(id);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const { data: page, error: listError } = useMessages(id, limit);
  // Keep showing the messages while a bigger page loads ("Load earlier messages").
  const [loaded, setLoaded] = useState(page);
  if (page && page !== loaded) setLoaded(page);
  const markRead = useMarkChatRead();
  const view = chat ? myView(chat, currentUser) : null;
  const [local, setLocal] = useState<Local[]>([]);
  usePageTitle(view?.title ?? "Chat");

  const { call: markReadCall } = markRead;
  useEffect(() => {
    if (id && view?.unread) markReadCall({ chat: id }).catch(() => undefined);
  }, [id, view?.unread, markReadCall]);

  const onServer = new Set(loaded?.map((m) => m.name));
  const messages: Local[] = [
    ...(loaded ?? []).map((m) => ({ ...m, key: m.name })).reverse(),
    ...local.filter((m) => !m.name || !onServer.has(m.name)),
  ];
  const newest = messages.at(-1)?.key;
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: "end" }); // returns a Promise in newer browsers: not a cleanup
  }, [newest]);

  if (error) return <ErrorAlert error={error} />;
  if (!chat || !loaded) return <Loading />;
  return (
    <>
      <TopBar title={view?.title ?? ""} back="/chats" />
      <PageBody className="flex min-h-[calc(100dvh-10rem)] flex-col space-y-0 pb-0 md:min-h-[calc(100dvh-5rem)]">
        <ErrorAlert error={listError} />
        {loaded.length === limit && (
          <Button variant="ghost" className="mx-auto mb-3 h-9 text-sm" onClick={() => setLimit((n) => n + PAGE_SIZE)}>
            Load earlier messages
          </Button>
        )}
        {!messages.length && <p className="m-auto py-10 text-center text-sm text-ink-muted">No messages yet. Say hello!</p>}
        <ol aria-label="Messages" className="flex flex-1 flex-col justify-end gap-1.5">
          {messages.map((m, i) => {
            const day = m.creation && dayLabel(m.creation);
            const newDay = day && day !== (messages[i - 1]?.creation && dayLabel(messages[i - 1].creation!));
            return (
              <li key={m.key} className="contents">
                {newDay && (
                  <p className="my-2 self-center rounded-full bg-sunken px-3 py-1 text-xs font-semibold text-ink-muted">{day}</p>
                )}
                <Bubble message={m} mine={m.sending || m.sender === currentUser} />
              </li>
            );
          })}
        </ol>
        <div ref={end} />
        <Composer chat={chat.name} onLocal={setLocal} />
      </PageBody>
    </>
  );
}

function Bubble({ message, mine }: { message: Local; mine: boolean | undefined }) {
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
          <img src={message.image} alt="Photo" loading="lazy" className="h-48 w-64 max-w-full rounded-xl bg-sunken object-cover" />
        </a>
      )}
      {message.text && <p className="whitespace-pre-wrap break-words">{message.text}</p>}
      <p className="mt-0.5 text-right text-[11px] text-ink-muted">
        {message.sending ? "Sending…" : message.creation && formatClock(message.creation)}
      </p>
    </div>
  );
}

/** Text box, photo button and Send. Enter sends, Shift+Enter adds a line. */
function Composer({ chat, onLocal }: { chat: string; onLocal: (update: (list: Local[]) => Local[]) => void }) {
  const { create } = useSendMessage();
  const { upload } = useUpload();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<unknown>(null);

  async function send(message: Omit<Local, "key">, work: () => Promise<Partial<ChatMessage>>) {
    const key = `local-${Date.now()}-${Math.random()}`;
    setError(null);
    onLocal((list) => [...list, { ...message, key, sending: true }]);
    try {
      const saved = await work();
      onLocal((list) => list.map((m) => (m.key === key ? { ...saved, key } : m)));
      return true;
    } catch (e) {
      onLocal((list) => list.filter((m) => m.key !== key));
      setError(e);
      return false;
    }
  }

  async function sendText(e?: FormEvent) {
    e?.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    if (!(await send({ text }, () => create({ chat, text })))) setDraft(text);
  }

  function sendPhoto(file: File) {
    if (file.size > MAX_PHOTO_MB * 1024 * 1024) return setError(`Photos can be up to ${MAX_PHOTO_MB} MB.`);
    const preview = URL.createObjectURL?.(file);
    void send({ image: preview }, async () => {
      const { file_url } = await upload(file, { isPrivate: true });
      return create({ chat, image: file_url });
    });
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) void sendText(e);
  }

  return (
    <div className="sticky bottom-16 -mx-4 mt-3 border-t border-line bg-page px-4 py-3 sm:-mx-6 sm:px-6 md:bottom-0">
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
          enterKeyHint="send"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-line bg-card px-4 py-2.5 text-[15px] [field-sizing:content] focus:border-brand focus:outline-none"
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
  );
}
