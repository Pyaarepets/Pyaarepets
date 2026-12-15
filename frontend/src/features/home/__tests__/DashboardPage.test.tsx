import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
  it("shows pets, the two actions, what's due and Find care", async () => {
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
    expect(screen.getByRole("link", { name: "Milo" })).toHaveAttribute("href", `/pets/${PET.name}`);
    expect(screen.getByRole("link", { name: "Add pet" })).toHaveAttribute("href", "/pets?add=1");
    expect(screen.getByRole("link", { name: /Verified vets and groomers in Surat/ })).toHaveAttribute("href", "/care");
  });

  it("with one pet, Add health record and Share passport go straight to that pet", async () => {
    const user = userEvent.setup();
    signedInParent({ [HOME]: () => ok(home()), [`GET Pet/${PET.name}`]: () => ({ status: 200, body: { data: PET } }) });
    renderWithProviders(<AppRoutes />, { route: "/home" });
    await user.click(await screen.findByRole("button", { name: "Add health record" }));
    expect(await screen.findByRole("heading", { name: "Add health record" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("with several pets, asks which pet first", async () => {
    const user = userEvent.setup();
    const luna = { ...PET, name: "PET-2", pet_name: "Luna", breed: "Persian", species: "Cat" as const };
    signedInParent({ [HOME]: () => ok(home({ pets: [PET, luna] })) });
    renderWithProviders(<AppRoutes />, { route: "/home" });
    await user.click(await screen.findByRole("button", { name: "Add health record" }));
    let sheet = screen.getByRole("dialog", { name: "Which pet is this record for?" });
    expect(within(sheet).getByText("Choose a pet to add a vaccine, vet visit, weight or other health record.")).toBeInTheDocument();
    expect(within(sheet).getByRole("link", { name: /Luna/ })).toHaveAttribute("href", "/pets/PET-2/records/new");
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Share passport" }));
    sheet = screen.getByRole("dialog", { name: "Whose passport do you want to share?" });
    expect(within(sheet).getByRole("link", { name: /Milo/ })).toHaveAttribute("href", `/pets/${PET.name}/passport`);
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
    expect(screen.queryByRole("button", { name: "Add health record" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add pet" })).toHaveAttribute("href", "/pets?add=1");
  });
});
