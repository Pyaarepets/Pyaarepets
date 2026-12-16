import { useBusinessEnquiries } from "@/features/business/api";
import { useMyEnquiries } from "@/features/care/api";
import { useUnreadChats } from "@/features/chat/api";

/**
 * What is waiting in the Inbox: unread chat messages, plus enquiries that need this person
 * (a business: new enquiries to answer; a parent: proposed times to confirm). `business` unknown yet: chats only.
 */
export function useInboxCounts(business: boolean | undefined) {
  const chats = useUnreadChats();
  const { data: mine } = useMyEnquiries(business === false);
  const { data: received } = useBusinessEnquiries(business === true);
  const enquiries = business
    ? (received ?? []).filter((e) => e.status === "Submitted").length
    : (mine ?? []).filter((e) => e.status === "Appointment Proposed").length;
  return { chats, enquiries, total: chats + enquiries };
}
