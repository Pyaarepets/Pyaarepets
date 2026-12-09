import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { addDays, todayISO } from "@/lib/format";
import { renderWithProviders } from "@/test/render";
import { data, frappeError, ok, signedInParent } from "@/test/frappe-mock";
import { PET, REMINDER } from "@/test/fixtures";

const PET_URL = `Pet/${PET.name}`;
const BREEDS = [{ name: "Golden Retriever", species: "Dog" }];

describe("Your pets", () => {
  it("lists active pets over REST", async () => {
    const api = signedInParent({ "GET Pet": () => data([PET]) });
    renderWithProviders(<AppRoutes />, { route: "/pets" });
    expect(await screen.findByText("1 pet · private to you")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Milo/ })).toHaveTextContent("Golden Retriever · Male");
    expect(JSON.parse(api.callsTo("GET Pet")[0].data.filters as string)).toEqual([["status", "=", "Active"]]);
  });

  it("validates, then creates the pet with a breed for its species and opens its profile", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      "GET Pet": () => data([]),
      "GET Breed": () => data(BREEDS),
      "POST Pet": () => data(PET),
      [`GET ${PET_URL}`]: () => data(PET),
      upload_file: () => ok({ name: "F-1", file_url: "/files/milo.jpg" }),
      [`PUT ${PET_URL}`]: () => data({ ...PET, photo: "/files/milo.jpg" }),
    });
    renderWithProviders(<AppRoutes />, { route: "/pets" });
    await user.click(await screen.findByRole("button", { name: "Add a pet" }));
    expect(screen.getByText("Photo (optional)")).toBeInTheDocument();
    await user.upload(screen.getByLabelText("Upload photo"), new File(["x"], "milo.jpg", { type: "image/jpeg" }));
    expect(screen.getByLabelText("Change photo")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Microchip ID (optional)"), "12-34");
    await user.click(screen.getByRole("button", { name: "Add pet" }));
    expect(screen.getByLabelText("Name")).toHaveAccessibleDescription("Add your pet's name (1–40 characters)");
    expect(api.callsTo("POST Pet")).toHaveLength(0);

    await user.type(screen.getByLabelText("Name"), " Milo ");
    await user.clear(screen.getByLabelText("Microchip ID (optional)"));
    await user.selectOptions(await screen.findByLabelText("Breed (optional)"), "Golden Retriever");
    await user.selectOptions(screen.getByLabelText("Sex"), "Male");
    await user.click(screen.getByRole("button", { name: "Add pet" }));
    await waitFor(() => expect(api.callsTo("POST Pet")).toHaveLength(1));
    expect(api.callsTo("POST Pet")[0].data).toMatchObject({
      pet_name: "Milo",
      species: "Dog",
      breed: "Golden Retriever",
      sex: "Male",
      microchip_id: null,
    });
    expect(await screen.findByText("Profile 62% complete")).toBeInTheDocument();
    expect(api.callsTo("upload_file")).toHaveLength(1);
    expect(api.callsTo(`PUT ${PET_URL}`)[0].data).toEqual({ photo: "/files/milo.jpg" });
  });

  it("shows the server's reason when a pet can't be saved", async () => {
    const user = userEvent.setup();
    signedInParent({
      "GET Pet": () => data([]),
      "GET Breed": () => data([]),
      "POST Pet": () => frappeError(417, "Only Pet Parents can add pets."),
    });
    renderWithProviders(<AppRoutes />, { route: "/pets?add=1" });
    await user.type(await screen.findByLabelText("Name"), "Milo");
    await user.click(screen.getByRole("button", { name: "Add pet" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Only Pet Parents can add pets.");
  });
});

describe("Pet profile", () => {
  it("shows profile completeness with a bar and links to add what's missing", async () => {
    const user = userEvent.setup();
    signedInParent({ [`GET ${PET_URL}`]: () => data(PET), "GET Breed": () => data(BREEDS) });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}` });
    expect(await screen.findByText("Profile 62% complete")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Profile complete" })).toHaveAttribute("aria-valuenow", "62");
    expect(screen.getByText(/29.6 kg/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Health timeline" })).toHaveAttribute("href", `/pets/${PET.name}/timeline`);
    expect(screen.getByRole("link", { name: "Digital passport" })).toHaveAttribute("href", `/pets/${PET.name}/passport`);
    expect(screen.queryByRole("link", { name: "Documents" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Change photo" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "photo" }));
    expect(screen.getByLabelText("Upload photo")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "deworming record" }));
    expect(await screen.findByRole("heading", { name: "Add record" })).toBeInTheDocument();
  });

  it("tapping the photo offers upload new photo and remove photo", async () => {
    const user = userEvent.setup();
    const withPhoto = { ...PET, photo: "/files/milo.jpg" };
    const api = signedInParent({
      [`GET ${PET_URL}`]: () => data(withPhoto),
      [`PUT ${PET_URL}`]: () => data({ ...withPhoto, photo: null }),
    });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}` });
    await user.click(await screen.findByRole("button", { name: "Photo of Milo" }));
    expect(screen.getByLabelText("Upload new photo")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove photo" }));
    await waitFor(() => expect(api.callsTo(`PUT ${PET_URL}`)[0]?.data).toEqual({ photo: null }));
  });

  it("archives over REST, and deletes only after confirmation", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      [`GET ${PET_URL}`]: () => data(PET),
      [`PUT ${PET_URL}`]: () => data({ ...PET, status: "Archived" }),
      [`DELETE ${PET_URL}`]: () => data("ok"),
      "GET Pet": () => data([]),
    });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}` });
    await user.click(await screen.findByRole("button", { name: "Archive" }));
    await waitFor(() => expect(api.callsTo(`PUT ${PET_URL}`)[0]?.data).toEqual({ status: "Archived" }));
    await user.click(screen.getByRole("button", { name: /Delete pet/ }));
    expect(api.callsTo(`DELETE ${PET_URL}`)).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Yes, delete Milo and all records" }));
    await waitFor(() => expect(api.callsTo(`DELETE ${PET_URL}`)).toHaveLength(1));
    expect(await screen.findByRole("heading", { name: "Your pets" })).toBeInTheDocument();
  });
});

describe("Health timeline", () => {
  const records = [
    { name: "HR-2", record_type: "Weight", title: "Weight", record_date: "2026-11-02", weight_kg: 29.6, clinic_or_vet: null, next_due_date: null },
    { name: "HR-1", record_type: "Vaccination", title: "Rabies", record_date: "2025-12-07", weight_kg: null, clinic_or_vet: "Sample clinic", next_due_date: "2026-12-07", attachment: "/private/files/rabies.pdf" },
  ];

  it("groups by month and filters by type on the server", async () => {
    const user = userEvent.setup();
    const api = signedInParent({ [`GET ${PET_URL}`]: () => data(PET), "GET Pet Health Record": () => data(records) });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}/timeline` });
    expect(await screen.findByRole("heading", { name: "November 2026" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "December 2025" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Weight · 29.6 kg" })).toBeInTheDocument();
    expect(screen.getByText(/Next due 7 Dec 2026/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View attachment" })).toHaveAttribute("href", "/private/files/rabies.pdf");
    await user.click(screen.getByRole("tab", { name: "Vaccination" }));
    await waitFor(() =>
      expect(JSON.parse(api.callsTo("GET Pet Health Record").at(-1)?.data.filters as string)).toEqual([
        ["pet", "=", PET.name],
        ["record_type", "=", "Vaccination"],
      ]),
    );
  });

  it("shows an empty state", async () => {
    signedInParent({ [`GET ${PET_URL}`]: () => data(PET), "GET Pet Health Record": () => data([]) });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}/timeline` });
    expect(await screen.findByRole("heading", { name: "No records yet" })).toBeInTheDocument();
  });
});

describe("Add health record", () => {
  it("validates type-specific fields, then creates the record with a reminder", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      [`GET ${PET_URL}`]: () => data(PET),
      "POST Pet Health Record": () => data({ name: "HR-9" }),
      "GET Pet Health Record": () => data([]),
    });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}/records/new` });
    await user.click(await screen.findByRole("button", { name: "Save record" }));
    expect(screen.getByText("Please fix 1 field.")).toBeInTheDocument();
    expect(screen.getByLabelText("Vaccine")).toHaveAccessibleDescription("Enter what was given or done");

    await user.click(screen.getByRole("radio", { name: "Weight" }));
    await user.type(screen.getByLabelText("Weight (kg)"), "250");
    await user.click(screen.getByRole("button", { name: "Save record" }));
    expect(screen.getByLabelText("Weight (kg)")).toHaveAccessibleDescription("Enter a weight between 0.01 and 200 kg");

    await user.click(screen.getByRole("radio", { name: "Vaccination" }));
    await user.type(screen.getByLabelText("Vaccine"), "Rabies");
    await user.type(screen.getByLabelText("Next due (optional)"), "2027-12-07");
    await user.click(screen.getByRole("button", { name: "Save record" }));
    await waitFor(() => expect(api.callsTo("POST Pet Health Record")).toHaveLength(1));
    expect(api.callsTo("POST Pet Health Record")[0].data).toMatchObject({
      pet: PET.name,
      record_type: "Vaccination",
      title: "Rabies",
      record_date: todayISO(),
      next_due_date: "2027-12-07",
      remind_on_due: 1,
      weight_kg: null,
    });
    expect(await screen.findByRole("heading", { name: "Health timeline" })).toBeInTheDocument();
  });

  it("attaches a file to the new record", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      [`GET ${PET_URL}`]: () => data(PET),
      "POST Pet Health Record": () => data({ name: "HR-9" }),
      "GET Pet Health Record": () => data([]),
      upload_file: () => ok({ name: "F-2", file_url: "/private/files/rx.pdf" }),
      "PUT Pet Health Record/HR-9": () => data({ name: "HR-9", attachment: "/private/files/rx.pdf" }),
    });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}/records/new` });
    await user.type(await screen.findByLabelText("Vaccine"), "Rabies");
    await user.upload(screen.getByLabelText("Attach file"), new File(["x"], "rx.pdf", { type: "application/pdf" }));
    expect(screen.getByText("rx.pdf")).toBeInTheDocument();
    expect(screen.getByLabelText("Change file")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save record" }));
    await waitFor(() => expect(api.callsTo("PUT Pet Health Record/HR-9")[0]?.data).toEqual({ attachment: "/private/files/rx.pdf" }));
    expect(api.callsTo("upload_file")).toHaveLength(1);
  });
});

describe("Reminders", () => {
  it("marks done, snoozes from today and dismisses over REST", async () => {
    const user = userEvent.setup();
    const due = addDays(todayISO(), -2);
    const api = signedInParent({
      "GET Pet Reminder": () => data([{ ...REMINDER, due_date: due }]),
      "GET Pet": () => data([PET]),
      [`PUT Pet Reminder/${REMINDER.name}`]: () => data(REMINDER),
      [`DELETE Pet Reminder/${REMINDER.name}`]: () => data("ok"),
    });
    renderWithProviders(<AppRoutes />, { route: "/reminders" });
    const row = (await screen.findByText("Milo · Rabies booster")).closest("li")!;
    await user.click(within(row).getByRole("button", { name: "Mark done" }));
    await user.click(within(row).getByRole("button", { name: "Snooze 3 days" }));
    await user.click(within(row).getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(api.callsTo(`DELETE Pet Reminder/${REMINDER.name}`)).toHaveLength(1));
    expect(api.callsTo(`PUT Pet Reminder/${REMINDER.name}`).map((c) => c.data)).toEqual([
      { status: "Done" },
      { status: "Snoozed", due_date: addDays(todayISO(), 3) },
    ]);
  });

  it("adds a reminder for a pet", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      "GET Pet Reminder": () => data([]),
      "GET Pet": () => data([PET]),
      "POST Pet Reminder": () => data(REMINDER),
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
      expect(api.callsTo("POST Pet Reminder")[0]?.data).toEqual({ pet: PET.name, title: "Deworming", due_date: "2027-01-10" }),
    );
  });
});
