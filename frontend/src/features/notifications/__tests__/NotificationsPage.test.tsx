import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { renderWithProviders } from "@/test/render";
import { ok, signedInParent, signedInProvider } from "@/test/frappe-mock";

const N = "frappe.desk.doctype.notification_log.notification_log.";

describe("Notifications", () => {
  const logs = [
    { name: "n1", subject: "Milo has a reminder due on 7 Dec 2026", link: "/reminders", read: 0, creation: "2026-12-01 09:00:00" },
    { name: "n2", subject: "Enquiry update: Confirmed", link: "/enquiries", read: 1, creation: "2026-11-30 09:00:00" },
  ];

  it("marks all as read and opens the related page", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      [`${N}get_notification_logs`]: () => ok({ notification_logs: logs }),
      [`${N}mark_all_as_read`]: () => ok(null),
      [`${N}mark_as_read`]: () => ok(null),
      "pyaarepets.api.pets.list_reminders": () => ok([]),
      "pyaarepets.api.pets.list_pets": () => ok([]),
    });
    renderWithProviders(<AppRoutes />, { route: "/notifications" });
    expect(await screen.findByText("1 unread")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Mark all as read" }));
    await waitFor(() => expect(api.callsTo(`${N}mark_all_as_read`)).toHaveLength(1));
    await user.click(screen.getByRole("button", { name: /Milo has a reminder/ }));
    await waitFor(() => expect(api.callsTo(`${N}mark_as_read`)[0]?.data).toEqual({ docname: "n1" }));
    expect(await screen.findByRole("heading", { name: "Reminders" })).toBeInTheDocument();
  });

  it("a business opens a notification, and Back returns to Notifications", async () => {
    const user = userEvent.setup();
    signedInProvider({
      [`${N}get_notification_logs`]: () =>
        ok({ notification_logs: [{ name: "n3", subject: "New enquiry from Riya", link: "/business/enquiries", read: 1, creation: "2026-12-01 09:00:00" }] }),
      "pyaarepets.api.provider.list_business_enquiries": () => ok([]),
    });
    renderWithProviders(<AppRoutes />, { route: "/notifications", from: ["/business", "/account"] });
    expect(await screen.findByRole("heading", { name: "Notifications" })).toBeInTheDocument();
    expect(screen.queryByText(/never include health details/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /New enquiry from Riya/ }));
    expect(await screen.findByRole("heading", { name: "Enquiries" })).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Back" }));
    expect(await screen.findByRole("heading", { name: "Notifications" })).toBeInTheDocument();
  });
});
