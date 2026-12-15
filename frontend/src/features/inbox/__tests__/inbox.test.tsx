import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { renderWithProviders } from "@/test/render";
import { data, ok, PROFILE, signedInParent, signedInProvider } from "@/test/frappe-mock";

const unreadChat = (unread: number, mine: "parent" | "provider") => ({
  name: `CHAT-${unread}`,
  service_provider: "SP-2026-00001",
  provider_name: "Paws & Claws Grooming",
  parent_name: "Asha Patel",
  parent_user: mine === "parent" ? PROFILE.email : "meera@example.com",
  provider_user: mine === "provider" ? PROFILE.email : "kunal@example.com",
  last_message: "Hello",
  last_sender: "someone@example.com",
  last_message_on: "2026-12-14 10:00:00",
  parent_unread: mine === "parent" ? unread : 0,
  provider_unread: mine === "provider" ? unread : 0,
  parent_last_read_on: null,
  provider_last_read_on: null,
  blocked: 0,
  blocked_by: null,
});
const enquiry = (name: string, status: string) => ({
  name,
  provider_name: "Paws & Claws Grooming",
  pet_name: "Milo",
  service: null,
  status,
  provider_reply: null,
  appointment_on: null,
  creation: "2026-12-14 10:00:00",
});
const mainNav = () => screen.getAllByRole("navigation", { name: "Main" })[0];

describe("Inbox", () => {
  it("a pet parent's Inbox tab counts unread messages plus times to confirm, and shows the three tabs", async () => {
    signedInParent({
      "GET Chat": () => data([unreadChat(2, "parent")]),
      "GET Service Enquiry": () => data([enquiry("E-1", "Appointment Proposed"), enquiry("E-2", "Submitted")]),
    });
    renderWithProviders(<AppRoutes />, { route: "/enquiries" });
    expect(await screen.findByRole("heading", { level: 1, name: "Inbox" })).toBeInTheDocument();
    expect(await within(mainNav()).findByRole("link", { name: "Inbox 3 unread" })).toHaveAttribute("aria-current", "page");
    const tabs = screen.getByRole("navigation", { name: "Inbox" });
    expect(within(tabs).getByRole("link", { name: "Chats 2 unread" })).toHaveAttribute("href", "/chats");
    expect(within(tabs).getByRole("link", { name: "Enquiries 1 waiting" })).toHaveAttribute("aria-current", "page");
    expect(within(tabs).getByRole("link", { name: "Appointments" })).toHaveAttribute("href", "/enquiries?tab=appointments");
    expect(document.title).toBe("Inbox · PyaarePets");
  });

  it("a link to the Appointments tab opens it (phone alerts and emails)", async () => {
    signedInParent({ "GET Service Enquiry": () => data([enquiry("E-1", "Submitted")]) });
    renderWithProviders(<AppRoutes />, { route: "/enquiries?tab=appointments" });
    expect(await screen.findByRole("heading", { name: "No appointments yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Appointments" })).toHaveAttribute("aria-current", "page");
  });

  it("a business's Inbox tab counts unread messages plus new enquiries", async () => {
    signedInProvider({
      "GET Chat": () => data([unreadChat(1, "provider")]),
      "pyaarepets.api.provider.list_business_enquiries": () => ok([{ ...enquiry("E-3", "Submitted"), shared: {} }]),
    });
    renderWithProviders(<AppRoutes />, { route: "/chats" });
    expect(await screen.findByRole("heading", { level: 1, name: "Inbox" })).toBeInTheDocument();
    expect(await within(mainNav()).findByRole("link", { name: "Inbox 2 unread" })).toHaveAttribute("href", "/chats");
    expect(within(mainNav()).queryByRole("link", { name: /Pets/ })).not.toBeInTheDocument();
    const tabs = screen.getByRole("navigation", { name: "Inbox" });
    expect(within(tabs).getByRole("link", { name: "Chats 1 unread" })).toHaveAttribute("aria-current", "page");
    expect(within(tabs).getByRole("link", { name: "Enquiries 1 waiting" })).toHaveAttribute("href", "/business/enquiries");
  });
});
