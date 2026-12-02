import { useNavigate } from "react-router-dom";
import { PageBody, TopBar } from "@/components/AppShell";
import { ErrorAlert } from "@/components/ErrorAlert";
import { Icon } from "@/components/Icon";
import { Button, EmptyState, Loading, Note } from "@/components/ui";
import { useMarkAllRead, useMarkRead, useNotifications, type Notification } from "@/features/notifications/api";
import { cx } from "@/lib/cx";
import { formatDateTime } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";

/** PP-17 Notifications: unread state, mark all read, open the related page. */
export default function NotificationsPage() {
  usePageTitle("Notifications");
  const navigate = useNavigate();
  const { data, error } = useNotifications();
  const markAll = useMarkAllRead();
  const markOne = useMarkRead();
  const items = data?.notification_logs ?? [];
  const unread = items.filter((n) => !n.read).length;

  async function open(n: Notification) {
    if (!n.read) await markOne.call({ docname: n.name }).catch(() => undefined);
    if (n.link?.startsWith("/")) navigate(n.link);
  }

  return (
    <>
      <TopBar
        title="Notifications"
        subtitle={data ? `${unread} unread` : undefined}
        back="/home"
        action={
          unread > 0 && (
            <Button
              variant="ghost"
              className="h-10 px-3 text-sm"
              loading={markAll.loading}
              onClick={async () => {
                await markAll.call({}).catch(() => undefined);
              }}
            >
              Mark all as read
            </Button>
          )
        }
      />
      <PageBody>
        <ErrorAlert error={error || markAll.error} />
        {!data && !error && <Loading />}
        {data && !items.length && <EmptyState icon="bell" title="No notifications yet">Reminders and enquiry updates appear here.</EmptyState>}
        {items.length > 0 && (
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-card">
            {items.map((n) => (
              <li key={n.name}>
                <button
                  type="button"
                  onClick={() => open(n)}
                  className={cx("flex w-full items-start gap-3 px-4 py-3.5 text-left hover:bg-sunken", !n.read && "bg-brand-tint/40")}
                >
                  <Icon name="bell" className="mt-0.5 h-5 w-5 text-brand-text" />
                  <span className="flex-1">
                    <span className={cx("block", !n.read && "font-semibold")}>{n.subject}</span>
                    <span className="block text-sm text-ink-muted">
                      {formatDateTime(n.creation)}
                      {!n.read && " · unread"}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <Note icon="lock">Emails and notifications never include health details, only a prompt to open PyaarePets.</Note>
      </PageBody>
    </>
  );
}
