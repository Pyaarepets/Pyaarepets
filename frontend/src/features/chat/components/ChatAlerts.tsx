import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useFrappeAuth } from "frappe-react-sdk";
import { Icon } from "@/components/Icon";
import { CHAT_EVENT, READ_EVENT, useChatCache, useSavePush, type ChatEvent, type ReadEvent } from "@/features/chat/api";
import { notificationsAllowed } from "@/features/chat/push";
import { useRealtime } from "@/lib/frappe";

const SHOW_MS = 6000;

/**
 * Every pushed message and read receipt goes into the cached chats (no request). A message from the other
 * person also shows a banner in the app. Alerts while the app is in the background or closed come from
 * Web Push through the service worker; this keeps the browser's subscription saved.
 */
export function ChatAlerts() {
  const { currentUser } = useFrappeAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const cache = useChatCache();
  const [alert, setAlert] = useState<ChatEvent | null>(null);
  const savePush = useSavePush();

  useEffect(() => {
    if (notificationsAllowed()) void savePush();
  }, [savePush]);

  useRealtime<ReadEvent>(READ_EVENT, cache.setReadOn);

  useRealtime<ChatEvent>(CHAT_EVENT, (message) => {
    cache.addMessage(message);
    if (message.sender === currentUser) return;
    if (pathname !== `/chats/${message.chat}`) setAlert(message);
  });

  useEffect(() => {
    if (!alert) return;
    const timer = setTimeout(() => setAlert(null), SHOW_MS);
    return () => clearTimeout(timer);
  }, [alert]);

  if (!alert) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-3 z-30 flex justify-center px-4">
      <button
        type="button"
        onClick={() => {
          setAlert(null);
          navigate(`/chats/${alert.chat}`);
        }}
        className="flex w-full max-w-md items-start gap-3 rounded-xl border border-line bg-card px-4 py-3 text-left shadow-lg"
      >
        <Icon name="chat" className="mt-0.5 h-5 w-5 shrink-0 text-brand-text" />
        <span className="min-w-0">
          <span className="block font-semibold">New message from {alert.sender_name}</span>
          <span className="block truncate text-sm text-ink-muted">{alert.text ?? "Photo"}</span>
        </span>
      </button>
    </div>
  );
}
