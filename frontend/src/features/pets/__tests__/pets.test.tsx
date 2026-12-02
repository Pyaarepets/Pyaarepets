import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { renderWithProviders } from "@/test/render";
import { frappeError, ok, signedInParent } from "@/test/frappe-mock";
import { PET, REMINDER } from "@/test/fixtures";
import { todayISO } from "@/lib/format";

const P = "pyaarepets.api.pets.";

describe("Your pets (PP-03)", () => {
  it("lists pets with completeness", async () => {
    signedInParent({ [`${P}list_pets`]: () => ok([PET]) });
    renderWithProviders(<AppRoutes />, { route: "/pets" });
    expect(await screen.findByText("1 pet · private to you")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Milo/ })).toHaveTextContent("Golden Retriever · Male");
  });

  it("adds a pet after validating the form, then opens its profile", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      [`${P}list_pets`]: () => ok([]),
      [`${P}save_pet`]: () => ok(PET),
      [`${P}get_pet`]: () => ok(PET),
    });
    renderWithProviders(<AppRoutes />, { route: "/pets" });
    await user.click(await screen.findByRole("button", { name: "Add a pet" }));
    await user.type(screen.getByLabelText("Microchip ID (optional)"), "12-34");
    await user.click(screen.getByRole("button", { name: "Add pet" }));
    expect(screen.getByLabelText("Name")).toHaveAccessibleDescription("Add your pet's name (1–40 characters)");
    expect(screen.getByLabelText("Microchip ID (optional)")).toHaveAccessibleDescription(
      "A microchip ID has 9 to 15 letters or digits",
    );
    expect(api.callsTo(`${P}save_pet`)).toHaveLength(0);

    await user.type(screen.getByLabelText("Name"), " Milo ");
    await user.clear(screen.getByLabelText("Microchip ID (optional)"));
    await user.selectOptions(screen.getByLabelText("Sex"), "Male");
    await user.click(screen.getByRole("button", { name: "Add pet" }));
    await waitFor(() => expect(api.callsTo(`${P}save_pet`)).toHaveLength(1));
    expect(api.callsTo(`${P}save_pet`)[0].data).toMatchObject({
      pet_name: "Milo",
      species: "Dog",
      sex: "Male",
      microchip_id: null,
      date_of_birth: null,
    });
    expect(await screen.findByText("records complete")).toBeInTheDocument();
  });

  it("shows the server's reason when a pet can't be saved", async () => {
    const user = userEvent.setup();
    signedInParent({
      [`${P}list_pets`]: () => ok([]),
      [`${P}save_pet`]: () => frappeError(417, "Finish setting up your account (privacy choices) before adding a pet."),
    });
    renderWithProviders(<AppRoutes />, { route: "/pets?add=1" });
    await user.type(await screen.findByLabelText("Name"), "Milo");
    await user.click(screen.getByRole("button", { name: "Add pet" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Finish setting up your account");
  });
});

describe("Pet profile (PP-04)", () => {
  it("shows completeness, details and quick links", async () => {
    signedInParent({ [`${P}get_pet`]: () => ok(PET) });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}` });
    expect(await screen.findByText("62%")).toBeInTheDocument();
    expect(screen.getByText(/Add a photo and a microchip ID to complete it/)).toBeInTheDocument();
    expect(screen.getByText(/29.6 kg/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Health timeline" })).toHaveAttribute("href", `/pets/${PET.name}/timeline`);
    expect(screen.getByRole("link", { name: "Digital passport" })).toHaveAttribute("href", `/pets/${PET.name}/passport`);
  });

  it("archives, and deletes only after confirmation", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      [`${P}get_pet`]: () => ok(PET),
      [`${P}set_pet_status`]: () => ok({ ...PET, status: "Archived" }),
      [`${P}delete_pet`]: () => ok({ ok: true }),
      [`${P}list_pets`]: () => ok([]),
    });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}` });
    await user.click(await screen.findByRole("button", { name: "Archive" }));
    await waitFor(() => expect(api.callsTo(`${P}set_pet_status`)[0]?.data).toEqual({ name: PET.name, status: "Archived" }));

    await user.click(screen.getByRole("button", { name: /Delete pet/ }));
    expect(api.callsTo(`${P}delete_pet`)).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Yes, delete Milo and all records" }));
    await waitFor(() => expect(api.callsTo(`${P}delete_pet`)[0]?.data).toEqual({ name: PET.name }));
    expect(await screen.findByRole("heading", { name: "Your pets" })).toBeInTheDocument();
  });
});

describe("Health timeline (PP-05)", () => {
  const records = [
    { name: "HR-2", pet: PET.name, record_type: "Weight", title: "Weight", record_date: "2026-11-02", weight_kg: 29.6, clinic_or_vet: null, next_due_date: null, notes: null, attachment: null },
    { name: "HR-1", pet: PET.name, record_type: "Vaccination", title: "Rabies", record_date: "2025-12-07", weight_kg: null, clinic_or_vet: "Sample clinic", next_due_date: "2026-12-07", notes: null, attachment: null },
  ];

  it("groups by month and filters by type on the server", async () => {
    const user = userEvent.setup();
    const api = signedInParent({ [`${P}get_pet`]: () => ok(PET), [`${P}list_records`]: () => ok(records) });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}/timeline` });
    expect(await screen.findByRole("heading", { name: "November 2026" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "December 2025" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Weight · 29.6 kg" })).toBeInTheDocument();
    expect(screen.getByText(/Next due 7 Dec 2026/)).toBeInTheDocument();
    expect(screen.getByText(/doesn't give medical advice/)).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Vaccination" }));
    await waitFor(() =>
      expect(api.callsTo(`${P}list_records`).at(-1)?.data).toEqual({ pet: PET.name, record_type: "Vaccination" }),
    );
  });

  it("shows an empty state", async () => {
    signedInParent({ [`${P}get_pet`]: () => ok(PET), [`${P}list_records`]: () => ok([]) });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}/timeline` });
    expect(await screen.findByRole("heading", { name: "No records yet" })).toBeInTheDocument();
  });
});

describe("Add health record (PP-06)", () => {
  it("validates type-specific fields, then saves with a reminder", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      [`${P}get_pet`]: () => ok(PET),
      [`${P}add_record`]: () => ok({ name: "HR-9" }),
      [`${P}list_records`]: () => ok([]),
    });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}/records/new` });
    await user.click(await screen.findByRole("button", { name: "Save record" }));
    expect(screen.getByText("Please fix 1 field.")).toBeInTheDocument();
    expect(screen.getByLabelText("Vaccine")).toHaveAccessibleDescription("Enter what was given or done");

    await user.click(screen.getByRole("button", { name: "Weight" }));
    await user.type(screen.getByLabelText("Weight (kg)"), "250");
    await user.click(screen.getByRole("button", { name: "Save record" }));
    expect(screen.getByLabelText("Weight (kg)")).toHaveAccessibleDescription("Enter a weight between 0.01 and 200 kg");

    await user.click(screen.getByRole("button", { name: "Vaccination" }));
    await user.type(screen.getByLabelText("Vaccine"), "Rabies");
    await user.type(screen.getByLabelText("Next due (optional)"), "2027-12-07");
    await user.click(screen.getByRole("button", { name: "Save record" }));
    await waitFor(() => expect(api.callsTo(`${P}add_record`)).toHaveLength(1));
    expect(api.callsTo(`${P}add_record`)[0].data).toMatchObject({
      pet: PET.name,
      record_type: "Vaccination",
      title: "Rabies",
      record_date: todayISO(),
      next_due_date: "2027-12-07",
      remind: true,
      weight_kg: null,
    });
    expect(await screen.findByRole("heading", { name: "Health timeline" })).toBeInTheDocument();
  });
});

describe("Documents (PP-07)", () => {
  it("lists private documents and deletes one", async () => {
    const user = userEvent.setup();
    const doc = { name: "f1", file_name: "prescription.pdf", file_url: "/private/files/prescription.pdf", file_size: 10, creation: "2026-11-18 10:00:00", attached_to_doctype: "Pet Health Record" };
    const api = signedInParent({
      [`${P}get_pet`]: () => ok(PET),
      [`${P}list_documents`]: () => ok([doc]),
      [`${P}delete_document`]: () => ok({ ok: true }),
    });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}/documents` });
    expect(await screen.findByText("prescription.pdf")).toBeInTheDocument();
    expect(screen.getByText(/Health record/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete prescription.pdf" }));
    await waitFor(() => expect(api.callsTo(`${P}delete_document`)[0]?.data).toEqual({ name: "f1" }));
  });
});

describe("Reminders (PP-08)", () => {
  it("marks done, snoozes and dismisses", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      [`${P}list_reminders`]: () => ok([REMINDER]),
      [`${P}list_pets`]: () => ok([PET]),
      [`${P}set_reminder_status`]: () => ok(REMINDER),
      [`${P}delete_reminder`]: () => ok({ ok: true }),
    });
    renderWithProviders(<AppRoutes />, { route: "/reminders" });
    const row = (await screen.findByText("Milo · Rabies booster")).closest("li")!;
    await user.click(within(row).getByRole("button", { name: "Mark done" }));
    await user.click(within(row).getByRole("button", { name: "Snooze 3 days" }));
    await user.click(within(row).getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(api.callsTo(`${P}delete_reminder`)).toHaveLength(1));
    expect(api.callsTo(`${P}set_reminder_status`).map((c) => c.data)).toEqual([
      { name: REMINDER.name, status: "Done" },
      { name: REMINDER.name, status: "Snoozed", snooze_days: 3 },
    ]);
  });

  it("adds a reminder for a pet", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      [`${P}list_reminders`]: () => ok([]),
      [`${P}list_pets`]: () => ok([PET]),
      [`${P}save_reminder`]: () => ok(REMINDER),
    });
    renderWithProviders(<AppRoutes />, { route: "/reminders" });
    expect(await screen.findByRole("heading", { name: "Nothing here" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add" }));
    await user.click(screen.getByRole("button", { name: "Save reminder" }));
    expect(screen.getByLabelText("Title")).toHaveAccessibleDescription("Add a short title");
    await user.type(screen.getByLabelText("Title"), "Deworming");
    await user.type(screen.getByLabelText("Due date"), "2027-01-10");
    await user.click(screen.getByRole("button", { name: "Save reminder" }));
    await waitFor(() =>
      expect(api.callsTo(`${P}save_reminder`)[0]?.data).toEqual({ pet: PET.name, title: "Deworming", due_date: "2027-01-10" }),
    );
  });
});
