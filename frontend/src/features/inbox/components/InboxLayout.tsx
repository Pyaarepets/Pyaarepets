import type { ReactNode } from "react";
import { PageBody, TopBar } from "@/components/AppShell";
import { LinkTabs } from "@/components/ui";
import { useInboxCounts } from "@/features/inbox/api";
import { usePageTitle } from "@/lib/usePageTitle";

export type InboxTab = "chats" | "enquiries" | "appointments";

/**
 * The Inbox: chats, enquiries and appointments under one title. Each tab is its own page (link),
 * so phone alerts, emails and old links open the right one.
 */
export function InboxLayout({
  tab,
  business,
  subtitle,
  children,
}: {
  tab: InboxTab;
  business: boolean;
  subtitle?: ReactNode;
  children: ReactNode;
}) {
  usePageTitle("Inbox");
  const counts = useInboxCounts(business);
  const enquiries = business ? "/business/enquiries" : "/enquiries";
  const tabs = [
    { value: "chats", label: "Chats", to: "/chats", count: counts.chats, countLabel: "unread" },
    { value: "enquiries", label: "Enquiries", to: enquiries, count: counts.enquiries, countLabel: "waiting" },
    { value: "appointments", label: "Appointments", to: `${enquiries}?tab=appointments` },
  ];
  return (
    <>
      <TopBar band eyebrow="Messages & requests" title="Inbox" subtitle={subtitle} />
      <PageBody>
        <LinkTabs label="Inbox" tabs={tabs} current={tab} />
        {children}
      </PageBody>
    </>
  );
}
