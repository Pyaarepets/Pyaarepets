import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AppRoutes } from "@/App";
import { RECORD_TYPES } from "@/features/pets/api";
import { addDays, todayISO } from "@/lib/format";
import { renderWithProviders } from "@/test/render";
import { data, frappeError, ok, signedInParent } from "@/test/frappe-mock";
import { PET, REMINDER } from "@/test/fixtures";

const PET_URL = `Pet/${PET.name}`;
const BREEDS = [{ name: "Golden Retriever", species: "Dog" }];

describe("A pet that can't be found", () => {
  it("keeps the page title and a way back, with a plain message", async () => {
    signedInParent({
      "GET Pet/PET-0000-99999": () => frappeError(404, "Pet PET-0000-99999 not found", "DoesNotExistError"),
      "GET File": () => data([]),
      "GET Pet Health Record": () => data([]),
      "GET Pet Reminder": () => data([]),
    });
    renderWithProviders(<AppRoutes />, { route: "/pets/PET-0000-99999" });
    expect(await screen.findByText("We couldn't find this. It may have been deleted, or the link is wrong.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Pet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/pets");
    expect(screen.queryByText(/PET-0000-99999/)).not.toBeInTheDocument();
  });
});

describe("Your pets", () => {
  it("lists all the parent's pets over REST (no archive filter)", async () => {
    const api = signedInParent({ "GET Pet": () => data([PET]), "GET Pet Reminder": () => data([]) });
    renderWithProviders(<AppRoutes />, { route: "/pets" });
    expect(await screen.findByText("1 pet · records stay private to you")).toBeInTheDocument();
    expect(screen.getByText("Your family")).toBeInTheDocument();
    const card = screen.getByRole("link", { name: /Milo/ });
    expect(card).toHaveTextContent("Golden Retriever · Male");
    expect(card).toHaveTextContent("29.6 kg");
    expect(card).toHaveTextContent("Profile 62% · add photo");
    const query = api.callsTo("GET Pet")[0].data;
    expect(String(query.filters ?? "")).not.toContain("status");
    expect(String(query.fields)).not.toContain("status");
  });

  it("each card says what's next: the soonest reminder, else what's missing, else all up to date", async () => {
    const complete = { ...PET, name: "PET-2", pet_name: "Luna", completeness: 100, missing_details: null };
    const third = { ...PET, name: "PET-3", pet_name: "Coco" };
    signedInParent({
      "GET Pet": () => data([PET, complete, third]),
      "GET Pet Reminder": () => data([REMINDER, { ...REMINDER, name: "REM-2", title: "Later one" }]),
    });
    renderWithProviders(<AppRoutes />, { route: "/pets" });
    expect(await screen.findByRole("link", { name: /Milo/ })).toHaveTextContent("Rabies booster · in 6 days");
    expect(screen.getByRole("link", { name: /Milo/ })).not.toHaveTextContent("Later one");
    expect(screen.getByRole("link", { name: /Luna/ })).toHaveTextContent("All care up to date");
    expect(screen.getByRole("link", { name: /Coco/ })).toHaveTextContent("Profile 62% · add photo");
  });

  it("validates, then creates the pet with a breed for its species and opens its profile", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      "GET Pet": () => data([]),
      "GET Breed": () => data(BREEDS),
      "POST Pet": () => data(PET),
      "POST Pet Health Record": () => data({ name: "HR-9" }),
      [`GET ${PET_URL}`]: () => data(PET),
      upload_file: () => ok({ name: "F-1", file_url: "/files/milo.jpg" }),
      [`PUT ${PET_URL}`]: () => data({ ...PET, photo: "/files/milo.jpg" }),
    });
    renderWithProviders(<AppRoutes />, { route: "/pets" });
    await user.click(await screen.findByRole("button", { name: "Add pet" }));
    expect(await screen.findByRole("dialog", { name: "Add a pet" })).toBeInTheDocument();
    expect(screen.getByText("Photo (optional)")).toBeInTheDocument();
    await user.upload(screen.getByLabelText("Upload photo"), new File(["x"], "milo.jpg", { type: "image/jpeg" }));
    expect(screen.getByLabelText("Change photo")).toBeInTheDocument();
    expect(screen.getByLabelText("Pet name")).toBeRequired();
    expect(screen.queryByLabelText(/Date of birth/)).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Microchip ID (optional)"), "12-34");
    expect(screen.getByRole("group", { name: "Age (optional)" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Years"), "41");
    await user.type(screen.getByLabelText("Months"), "12");
    await user.type(screen.getByLabelText("Weight in kg (optional)"), "250");
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add pet" }));
    expect(screen.getByLabelText("Pet name")).toHaveAccessibleDescription("Add your pet's name (1–40 characters)");
    expect(screen.getByLabelText("Years")).toHaveAccessibleDescription("Enter 0 to 40 years");
    expect(screen.getByLabelText("Months")).toHaveAccessibleDescription("Enter 0 to 11 months");
    expect(screen.getByLabelText("Weight in kg (optional)")).toHaveAccessibleDescription("Enter a weight between 0.01 and 200 kg");
    expect(api.callsTo("POST Pet")).toHaveLength(0);

    await user.type(screen.getByLabelText("Pet name"), " Milo ");
    await user.clear(screen.getByLabelText("Microchip ID (optional)"));
    await user.clear(screen.getByLabelText("Years"));
    await user.type(screen.getByLabelText("Years"), "3");
    await user.clear(screen.getByLabelText("Months"));
    await user.type(screen.getByLabelText("Months"), "4");
    await user.clear(screen.getByLabelText("Weight in kg (optional)"));
    await user.type(screen.getByLabelText("Weight in kg (optional)"), "29.6");
    await user.selectOptions(await screen.findByLabelText("Breed (optional)"), "Golden Retriever");
    await user.selectOptions(screen.getByLabelText("Sex"), "Male");
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add pet" }));
    await waitFor(() => expect(api.callsTo("POST Pet")).toHaveLength(1));
    expect(api.callsTo("POST Pet")[0].data).toMatchObject({
      pet_name: "Milo",
      species: "Dog",
      breed: "Golden Retriever",
      sex: "Male",
      microchip_id: null,
    });
    const born = new Date(String(api.callsTo("POST Pet")[0].data.date_of_birth));
    const now = new Date();
    expect((now.getFullYear() - born.getFullYear()) * 12 + now.getMonth() - born.getMonth()).toBe(40);
    await waitFor(() =>
      expect(api.callsTo("POST Pet Health Record")[0]?.data).toMatchObject({ pet: PET.name, record_type: "Weight", weight_kg: 29.6 }),
    );
    expect(await screen.findByRole("heading", { level: 1, name: "Milo" })).toBeInTheDocument();
    expect(api.callsTo("upload_file")).toHaveLength(1);
    expect(api.callsTo(`PUT ${PET_URL}`)[0].data).toEqual({ photo: "/files/milo.jpg" });
  });

  it("editing keeps the exact date of birth unless the age changes; clearing the age removes it", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      [`GET ${PET_URL}`]: () => data(PET),
      "GET Breed": () => data([]),
      [`PUT ${PET_URL}`]: () => data(PET),
    });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}` });
    await user.click(await screen.findByRole("button", { name: "More actions" }));
    await user.click(screen.getByRole("menuitem", { name: "Edit details" }));
    const dialog = (await screen.findByRole("button", { name: "Save changes" })).closest("form")!;
    expect(within(dialog).getByLabelText("Years")).not.toHaveValue(null);
    expect(within(dialog).getByLabelText("Months")).not.toHaveValue(null);
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(api.callsTo(`PUT ${PET_URL}`)).toHaveLength(1));
    expect(api.callsTo(`PUT ${PET_URL}`)[0].data).toMatchObject({ date_of_birth: "2023-06-01" });

    await user.click(await screen.findByRole("button", { name: "More actions" }));
    await user.click(screen.getByRole("menuitem", { name: "Edit details" }));
    const again = (await screen.findByRole("button", { name: "Save changes" })).closest("form")!;
    await user.clear(within(again).getByLabelText("Years"));
    await user.clear(within(again).getByLabelText("Months"));
    await user.click(within(again).getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(api.callsTo(`PUT ${PET_URL}`)).toHaveLength(2));
    expect(api.callsTo(`PUT ${PET_URL}`)[1].data).toMatchObject({ date_of_birth: null });
  });

  it("shows the server's reason when a pet can't be saved", async () => {
    const user = userEvent.setup();
    signedInParent({
      "GET Pet": () => data([]),
      "GET Breed": () => data([]),
      "POST Pet": () => frappeError(417, "Only Pet Parents can add pets."),
    });
    renderWithProviders(<AppRoutes />, { route: "/pets?add=1" });
    await user.type(await screen.findByLabelText("Pet name"), "Milo");
    await user.click(within(screen.getByRole("dialog", { name: "Add a pet" })).getByRole("button", { name: "Add pet" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Only Pet Parents can add pets.");
  });
});

describe("Pet profile", () => {
  it("shows the pet with stats, actions, upcoming care, a timeline preview and links to add what's missing", async () => {
    const user = userEvent.setup();
    const records = [
      { name: "HR-4", record_type: "Weight", title: "Weight", record_date: "2026-11-02", weight_kg: 29.6 },
      { name: "HR-3", record_type: "Vet Visit", title: "Ear check", record_date: "2026-10-01" },
      { name: "HR-2", record_type: "Vaccination", title: "Rabies", record_date: "2026-09-01" },
      { name: "HR-1", record_type: "Deworming", title: "Drontal", record_date: "2026-08-01" },
    ];
    const api = signedInParent({
      [`GET ${PET_URL}`]: () => data(PET),
      "GET Breed": () => data(BREEDS),
      "GET File": () => data([]),
      "GET Pet Health Record": (q) => data(records.slice(0, Number(q.limit))),
      "GET Pet Reminder": () => data([REMINDER]),
    });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}` });
    expect(await screen.findByRole("heading", { level: 1, name: "Milo" })).toBeInTheDocument();
    expect(await screen.findByText("4")).toBeInTheDocument();
    expect(screen.getByText("62%")).toBeInTheDocument();
    expect(screen.getAllByText("29.6 kg")).toHaveLength(2); // the Weight stat and the latest weigh-in
    expect(screen.getByRole("link", { name: "Add health record" })).toHaveAttribute("href", `/pets/${PET.name}/records/new`);
    // One way into the passport: the Share passport button opens the passport page.
    expect(screen.getByRole("link", { name: "Share passport" })).toHaveAttribute("href", `/pets/${PET.name}/passport`);
    expect(screen.queryByRole("link", { name: "View digital passport" })).not.toBeInTheDocument();
    // Upcoming care: this pet's open reminders, soonest first.
    expect(screen.getByText("Rabies booster")).toBeInTheDocument();
    expect(JSON.parse(api.callsTo("GET Pet Reminder")[0].data.filters as string)).toEqual([
      ["status", "!=", "Done"],
      ["pet", "=", PET.name],
    ]);
    // Timeline preview: only the latest three are loaded; the count comes with the pet.
    expect(await screen.findByText("Ear check")).toBeInTheDocument();
    expect(api.callsTo("GET Pet Health Record")[0].data.limit).toBe("3");
    expect(screen.queryByText("Drontal")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See all 4" })).toHaveAttribute("href", `/pets/${PET.name}/timeline`);

    // No photo yet: no empty photo box in the card; "photo" scrolls to the Photos section.
    expect(screen.queryByRole("button", { name: "Milo's photos" })).not.toBeInTheDocument();
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    await user.click(screen.getByRole("button", { name: "photo" }));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "deworming record" }));
    expect(await screen.findByRole("heading", { name: "Add health record" })).toBeInTheDocument();
  });

  it("shows empty upcoming care and timeline with what to do next", async () => {
    signedInParent({
      [`GET ${PET_URL}`]: () => data(PET),
      "GET File": () => data([]),
      "GET Pet Health Record": () => data([]),
      "GET Pet Reminder": () => data([]),
    });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}` });
    expect(await screen.findByText(/Nothing due\. Add a record with a next due date/)).toBeInTheDocument();
    expect(await screen.findByText(/No records yet\. Add a vaccine, vet visit or weight to start Milo's timeline\./)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /See all \d/ })).not.toBeInTheDocument();
  });

  it("photos: adds one (the first becomes the profile photo), sets another as profile and deletes", async () => {
    const user = userEvent.setup();
    const photos = [
      { name: "F-2", file_url: "/private/files/play.jpg" },
      { name: "F-1", file_url: "/files/milo.jpg" },
    ];
    const withPhoto = { ...PET, photo: "/files/milo.jpg" };
    const api = signedInParent({
      [`GET ${PET_URL}`]: () => data(withPhoto),
      [`PUT ${PET_URL}`]: () => data({ ...withPhoto, photo: null }),
      "GET File": () => data(photos),
      "DELETE File/F-1": () => data("ok"),
      "DELETE File/F-2": () => data("ok"),
      upload_file: () => ok({ name: "F-3", file_url: "/private/files/new.jpg" }),
      "pyaarepets.api.pets.set_profile_photo": () => ok({ photo: "/files/play.jpg" }),
    });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}` });
    expect(await screen.findByRole("img", { name: "Milo's profile photo" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Milo's photos" })).toHaveTextContent("2 photos");
    await user.click(screen.getByRole("button", { name: "Milo's photos" }));
    const sheet = await screen.findByRole("dialog", { name: "Milo's photos" });
    expect(within(sheet).getByText("Profile photo")).toBeInTheDocument();
    await user.upload(within(sheet).getByLabelText("Add photos"), new File(["x"], "new.jpg", { type: "image/jpeg" }));
    await waitFor(() => expect(api.callsTo("upload_file")).toHaveLength(1));
    // Milo already has a profile photo, so the new one is only added to the gallery.
    expect(api.callsTo("pyaarepets.api.pets.set_profile_photo")).toHaveLength(0);
    await user.click(within(sheet).getByRole("button", { name: "Set as profile" }));
    await waitFor(() =>
      expect(api.callsTo("pyaarepets.api.pets.set_profile_photo")[0]?.data).toEqual({ pet: PET.name, file: "F-2" }),
    );
    // Deleting the profile photo is one call; the server picks the next profile photo.
    await user.click(within(sheet).getAllByRole("button", { name: "Delete photo" })[1]);
    await waitFor(() => expect(api.callsTo("DELETE File/F-1")).toHaveLength(1));
    expect(api.callsTo(`PUT ${PET_URL}`)).toHaveLength(0);
  });

  it("photos: several can be added at once from the page, and the first becomes the profile photo", async () => {
    const user = userEvent.setup();
    let n = 0;
    const api = signedInParent({
      [`GET ${PET_URL}`]: () => data(PET),
      "GET File": () => data([]),
      upload_file: () => ok({ name: `F-${++n}`, file_url: `/private/files/${n}.jpg` }),
      "pyaarepets.api.pets.set_profile_photo": () => ok({ photo: "/files/1.jpg" }),
    });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}` });
    expect(await screen.findByText(/Add up to 10 photos of Milo\. The first one becomes the profile photo/)).toBeInTheDocument();
    const add = screen.getByLabelText("Add photos");
    expect(add).toHaveAttribute("multiple");
    await user.upload(add, [
      new File(["a"], "a.jpg", { type: "image/jpeg" }),
      new File(["b"], "b.jpg", { type: "image/jpeg" }),
    ]);
    await waitFor(() => expect(api.callsTo("upload_file")).toHaveLength(2));
    expect(api.callsTo("pyaarepets.api.pets.set_profile_photo").map((c) => c.data)).toEqual([{ pet: PET.name, file: "F-1" }]);
  });

  it("photos: picking more than fit adds only up to ten and says so", async () => {
    const user = userEvent.setup();
    const nine = Array.from({ length: 9 }, (_, i) => ({ name: `F-${i}`, file_url: `/private/files/${i}.jpg` }));
    const api = signedInParent({
      [`GET ${PET_URL}`]: () => data({ ...PET, photo: "/private/files/0.jpg" }),
      "GET File": () => data(nine),
      upload_file: () => ok({ name: "F-9", file_url: "/private/files/9.jpg" }),
    });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}` });
    expect(await screen.findByText("9 of 10")).toBeInTheDocument();
    await user.upload(screen.getByLabelText("Add photos"), [
      new File(["a"], "a.jpg", { type: "image/jpeg" }),
      new File(["b"], "b.jpg", { type: "image/jpeg" }),
      new File(["c"], "c.jpg", { type: "image/jpeg" }),
    ]);
    expect(await screen.findByText(/A pet can have up to 10 photos, so 2 photos weren't added/)).toBeInTheDocument();
    expect(api.callsTo("upload_file")).toHaveLength(1);
  });

  it("photos: with ten photos it asks to delete one first", async () => {
    const user = userEvent.setup();
    const ten = Array.from({ length: 10 }, (_, i) => ({ name: `F-${i}`, file_url: `/private/files/${i}.jpg` }));
    signedInParent({ [`GET ${PET_URL}`]: () => data(PET), "GET File": () => data(ten) });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}` });
    await user.click(await screen.findByRole("button", { name: "Manage" }));
    expect(screen.queryByLabelText("Add photos")).not.toBeInTheDocument();
    const sheet = await screen.findByRole("dialog", { name: "Milo's photos" });
    expect(within(sheet).getByText("You have 10 photos. Delete one to add another.")).toBeInTheDocument();
  });

  it("offers only Edit and Delete in the ⋯ menu, and deletes after showing everything that goes with the pet", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      [`GET ${PET_URL}`]: () => data(PET),
      [`DELETE ${PET_URL}`]: () => data("ok"),
      "pyaarepets.api.pets.get_delete_summary": () =>
        ok({ records: 4, reminders: 1, passport_links: 0, files: 3, enquiries: 1 }),
      "GET Pet": () => data([]),
    });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}` });
    expect(await screen.findByRole("heading", { level: 1, name: "Milo" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "More actions" }));
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent?.trim())).toEqual(["Edit details", "Delete pet"]);
    expect(screen.queryByText(/archive/i)).not.toBeInTheDocument();
    await user.click(screen.getByRole("menuitem", { name: "Delete pet" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete Milo?" });
    for (const item of ["4 health records", "1 reminder", "3 files"]) {
      expect(await within(dialog).findByText(item)).toBeInTheDocument();
    }
    expect(within(dialog).queryByText(/passport link/)).not.toBeInTheDocument();
    expect(within(dialog).getByText(/1 enquiry with providers: open ones are cancelled/)).toBeInTheDocument();
    expect(api.callsTo("pyaarepets.api.pets.get_delete_summary")[0].data).toEqual({ pet: PET.name });
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.callsTo(`DELETE ${PET_URL}`)).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "More actions" }));
    await user.click(screen.getByRole("menuitem", { name: "Delete pet" }));
    await user.click(await screen.findByRole("button", { name: "Delete Milo" }));
    await waitFor(() => expect(api.callsTo(`DELETE ${PET_URL}`)).toHaveLength(1));
    expect(await screen.findByRole("heading", { name: "Your pets" })).toBeInTheDocument();
  });
});

describe("Deleting a pet with nothing linked", () => {
  it("says nothing else goes with it", async () => {
    const user = userEvent.setup();
    signedInParent({
      [`GET ${PET_URL}`]: () => data(PET),
      "pyaarepets.api.pets.get_delete_summary": () =>
        ok({ records: 0, reminders: 0, passport_links: 0, files: 0, enquiries: 0 }),
    });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}` });
    await user.click(await screen.findByRole("button", { name: "More actions" }));
    await user.click(screen.getByRole("menuitem", { name: "Delete pet" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete Milo?" });
    expect(await within(dialog).findByText("This can't be undone. Nothing else is linked to Milo.")).toBeInTheDocument();
    expect(within(dialog).queryByText(/enquir/)).not.toBeInTheDocument();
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
    expect(screen.getByRole("heading", { name: "29.6 kg" })).toBeInTheDocument();
    expect(screen.getByText("Vaccination · Sample clinic")).toBeInTheDocument();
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

  it("has a filter for every record type, and adding from a filter starts on that type", async () => {
    const user = userEvent.setup();
    signedInParent({ [`GET ${PET_URL}`]: () => data(PET), "GET Pet Health Record": () => data([]) });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}/timeline` });
    const tabs = await screen.findAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["All", ...RECORD_TYPES]);
    await user.click(screen.getByRole("tab", { name: "Vet Visit" }));
    const [add, emptyAdd] = screen.getAllByRole("link", { name: "Add health record" });
    expect(emptyAdd).toHaveAttribute("href", add.getAttribute("href"));
    expect(add).toHaveAttribute("href", `/pets/${PET.name}/records/new?type=Vet%20Visit`);
    await user.click(add);
    expect(await screen.findByRole("radio", { name: "Vet Visit" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Vaccination" })).toHaveAttribute("aria-checked", "false");
    expect(screen.getAllByRole("radio")).toHaveLength(RECORD_TYPES.length);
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

  it("after saving a record, Back skips the finished form", async () => {
    const user = userEvent.setup();
    signedInParent({
      [`GET ${PET_URL}`]: () => data(PET),
      "POST Pet Health Record": () => data({ name: "HR-9" }),
      "GET Pet Health Record": () => data([]),
    });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}/records/new`, from: ["/help"] });
    await user.type(await screen.findByLabelText("Vaccine"), "Rabies");
    await user.click(screen.getByRole("button", { name: "Save record" }));
    expect(await screen.findByRole("heading", { name: "Health timeline" })).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Back" }));
    expect(await screen.findByRole("heading", { name: "Help & support" })).toBeInTheDocument();
  });

  it("an allergy has a diagnosed date and Ongoing/Resolved status, and no next due date", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      [`GET ${PET_URL}`]: () => data(PET),
      "POST Pet Health Record": () => data({ name: "HR-9" }),
      "GET Pet Health Record": () => data([]),
    });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}/records/new?type=${encodeURIComponent("Allergy / Condition")}` });
    expect(await screen.findByLabelText("Diagnosed on")).toHaveAccessibleDescription(
      "The date a vet confirmed it, or when you first noticed it.",
    );
    expect(screen.queryByLabelText(/Next due/)).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Ongoing" })).toHaveAttribute("aria-checked", "true");
    await user.type(screen.getByLabelText("Allergy or condition"), "Chicken allergy");
    await user.click(screen.getByRole("radio", { name: "Resolved" }));
    await user.click(screen.getByRole("button", { name: "Save record" }));
    await waitFor(() =>
      expect(api.callsTo("POST Pet Health Record")[0]?.data).toMatchObject({
        record_type: "Allergy / Condition",
        title: "Chicken allergy",
        condition_status: "Resolved",
        next_due_date: null,
        remind_on_due: 0,
      }),
    );
  });

  it("the timeline shows an allergy's diagnosed date and status", async () => {
    const allergy = { name: "HR-5", record_type: "Allergy / Condition", title: "Chicken allergy", record_date: "2026-10-05", condition_status: "Ongoing" };
    signedInParent({ [`GET ${PET_URL}`]: () => data(PET), "GET Pet Health Record": () => data([allergy]) });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}/timeline` });
    expect(await screen.findByText("Diagnosed 5 Oct 2026 · Ongoing")).toBeInTheDocument();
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
  it("marks done, and snoozes from today or dismisses from the Snooze menu, over REST", async () => {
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
    // Two buttons per reminder: Mark done and the Snooze menu.
    expect(within(row).getAllByRole("button").map((b) => b.textContent?.trim())).toEqual(["Mark done", "Snooze"]);
    await user.click(within(row).getByRole("button", { name: "Mark done" }));
    await user.click(within(row).getByRole("button", { name: "Snooze" }));
    expect(within(row).getAllByRole("menuitem").map((b) => b.textContent?.trim())).toEqual([
      "Snooze 1 day",
      "Snooze 3 days",
      "Snooze 7 days",
      "Dismiss reminder",
    ]);
    await user.click(within(row).getByRole("menuitem", { name: "Snooze 3 days" }));
    await user.click(within(row).getByRole("button", { name: "Snooze" }));
    await user.click(within(row).getByRole("menuitem", { name: "Dismiss reminder" }));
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
    expect(await screen.findByRole("heading", { name: "No reminders here" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add" }));
    await user.click(screen.getByRole("button", { name: "Save reminder" }));
    expect(screen.getByLabelText("Title")).toHaveAccessibleDescription("Add a title (up to 100 characters)");
    await user.type(screen.getByLabelText("Title"), "Deworming");
    await user.type(screen.getByLabelText("Due date"), "2027-01-10");
    await user.click(screen.getByRole("button", { name: "Save reminder" }));
    await waitFor(() =>
      expect(api.callsTo("POST Pet Reminder")[0]?.data).toEqual({ pet: PET.name, title: "Deworming", due_date: "2027-01-10" }),
    );
  });
});
