// In-app notifications: Frappe's standard Notification Log endpoints (no custom API).
import { useGetMethod, usePostMethod } from "@/lib/frappe";

export type Notification = {
  name: string;
  subject: string;
  link: string | null;
  read: 0 | 1;
  creation: string;
};

const M = "frappe.desk.doctype.notification_log.notification_log.";
export const NOTIFICATION_METHODS = {
  list: `${M}get_notification_logs`,
  markAll: `${M}mark_all_as_read`,
  markOne: `${M}mark_as_read`,
} as const;

export const useNotifications = () =>
  useGetMethod<{ notification_logs: Notification[] }>(NOTIFICATION_METHODS.list, { limit: 50 });
export const useMarkAllRead = () => usePostMethod<null>(NOTIFICATION_METHODS.markAll);
export const useMarkRead = () => usePostMethod<null>(NOTIFICATION_METHODS.markOne);
