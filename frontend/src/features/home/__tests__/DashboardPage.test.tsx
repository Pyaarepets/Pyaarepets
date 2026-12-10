import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { renderWithProviders } from "@/test/render";
import { ok, signedInParent } from "@/test/frappe-mock";
import { PET, REMINDER } from "@/test/fixtures";

const HOME = "pyaarepets.api.pets.get_home";
const home = (overrides = {}) => ({
  first_name: "Asha",
  city: "Surat",
  pets: [PET],
  due_reminders: [REMINDER],
  enquiry_update: null,
  unread_notifications: 2,
  ...overrides,
});

describe("Home dashboard", () => {
  it("shows what's due, quick actions and pets", async () => {
    signedInParent({ [HOME]: () => ok(home()) });
    renderWithProviders(<AppRoutes />, { route: "/home" });
    const title = await screen.findByRole("heading", { name: /^Good (morning|afternoon|evening), Asha$/ });
    const header = title.closest("header")!;
    expect(header).toHaveClass("bg-gradient-to-b");
    expect(header).not.toHaveClass("border-b");
    // No date or weekday under the greeting.
    expect(header).not.toHaveTextContent(new Date().toLocaleDateString("en-IN", { weekday: "long" }));
    expect(screen.getByText("Milo · Rabies booster")).toBeInTheDocument();
    expect(screen.getByText(/in 6 days/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Notifications, 2 unread" })).toHaveAttribute("href", "/notifications");
    expect(screen.getByRole("link", { name: "Add health record" })).toHaveAttribute("href", `/pets/${PET.name}/records/new`);
    expect(screen.getByRole("link", { name: "Share passport" })).toHaveAttribute("href", `/pets/${PET.name}/share`);
    expect(screen.getByRole("link", { name: /Milo.*62%/ })).toHaveAttribute("href", `/pets/${PET.name}`);
  });

  it("shows an enquiry waiting for confirmation", async () => {
    signedInParent({
      [HOME]: () =>
        ok(
          home({
            enquiry_update: {
              name: "ENQ-1",
              provider_name: "Paws & Claws Grooming",
              service: "Full groom",
              pet_name: "Milo",
              appointment_on: "2026-12-07 10:30:00",
            },
          }),
        ),
    });
    renderWithProviders(<AppRoutes />, { route: "/home" });
    expect(await screen.findByText("Paws & Claws Grooming")).toBeInTheDocument();
    expect(screen.getByText(/Full groom for Milo/)).toHaveTextContent("waiting for you to confirm");
  });

  it("empty states: no Due soon section when nothing is due, add your first pet", async () => {
    signedInParent({ [HOME]: () => ok(home({ pets: [], due_reminders: [] })) });
    renderWithProviders(<AppRoutes />, { route: "/home" });
    expect(await screen.findByRole("heading", { name: "Add your first pet" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Due soon" })).not.toBeInTheDocument();
    expect(screen.queryByText("All caught up.")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add health record" })).toHaveAttribute("href", "/pets");
  });
});
