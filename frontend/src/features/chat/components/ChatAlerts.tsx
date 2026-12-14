import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useFrappeAuth } from "frappe-react-sdk";
import { Icon } from "@/components/Icon";
import { CHAT_EVENT, useChatCache, type ChatEvent } from "@/features/chat/api";
import { useRealtime } from "@/lib/frappe";

const SHOW_MS = 6000;

/**
 * Every pushed message goes into the cached chats (no request). One from the other person also shows a
 * banner in the app, plus a system notification while the tab is in the background (title only: the
 * message text stays inside the app).
 */
export function ChatAlerts() {
  const { currentUser } = useFrappeAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const cache = useChatCache();
  const [alert, setAlert] = useState<ChatEvent | null>(null);

  useRealtime<ChatEvent>(CHAT_EVENT, (message) => {
    cache.addMessage(message);
    if (message.sender === currentUser) return;
    const link = `/chats/${message.chat}`;
    if (document.hidden && "Notification" in window && Notification.permission === "granted") {
      const notification = new Notification(`New message from ${message.sender_name}`, { tag: message.chat });
      notification.onclick = () => {
        window.focus();
        navigate(link);
        notification.close();
      };
    }
    if (pathname !== link) setAlert(message);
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
