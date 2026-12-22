import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { renderWithProviders } from "@/test/render";
import { data, ok, signedInParent } from "@/test/frappe-mock";
import { LISTING, PET } from "@/test/fixtures";

const C = "pyaarepets.api.care.";
const CARD = {
  name: LISTING.name,
  business_name: LISTING.business_name,
  categories: ["Grooming", "Boarding"],
  area: "Adajan",
  accepting_enquiries: 1,
  price_from: 450,
};

describe("Find care", () => {
  it("opens on the category in the link", async () => {
    const api = signedInParent({
      [`${C}list_categories`]: () => ok([{ name: "Boarding & day-care", category_name_gu: null }]),
      [`${C}search_providers`]: () => ok({ providers: [CARD], areas: [] }),
    });
    renderWithProviders(<AppRoutes />, { route: "/care?category=Boarding%20%26%20day-care" });
    expect(await screen.findByRole("radio", { name: "Boarding & day-care", checked: true })).toBeInTheDocument();
    expect(api.callsTo(`${C}search_providers`)[0].data).toEqual({ category: "Boarding & day-care" });
  });

  it("lists verified providers and filters by category and area", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      [`${C}list_categories`]: () => ok([{ name: "Grooming", category_name_gu: null }]),
      [`${C}search_providers`]: () => ok({ providers: [CARD], areas: ["Adajan", "Vesu"] }),
    });
    renderWithProviders(<AppRoutes />, { route: "/care" });
    expect(await screen.findByRole("heading", { name: "Find pet care" })).toBeInTheDocument();
    expect(screen.getByText("Groomers, vets, boarding and more in Surat")).toBeInTheDocument();
    expect(await screen.findByText("1 business found")).toBeInTheDocument();
    const card = screen.getByRole("link", { name: /Paws & Claws Grooming/ });
    expect(card).toHaveTextContent("Verified");
    expect(card).not.toHaveTextContent(/reviewed|2026/);
    expect(card).toHaveTextContent("Adajan · Grooming, Boarding");
    expect(card).toHaveTextContent("From ₹450");
    await user.click(screen.getByRole("radio", { name: "Grooming" }));
    await user.selectOptions(screen.getByLabelText("Area"), "Vesu");
    await waitFor(() => expect(api.callsTo(`${C}search_providers`).at(-1)?.data).toEqual({ category: "Grooming", area: "Vesu" }));
  });

  it("searches by business name once typing pauses and keeps the last results on screen meanwhile", async () => {
    const user = userEvent.setup();
    let release: () => void = () => undefined;
    const api = signedInParent({
      [`${C}list_categories`]: () => ok([]),
      [`${C}search_providers`]: async (q) => {
        if (q.query) await new Promise<void>((resolve) => (release = resolve));
        return ok({ providers: q.query === "zzz" ? [] : [CARD], areas: [] });
      },
    });
    renderWithProviders(<AppRoutes />, { route: "/care" });
    expect(await screen.findByText("1 business found")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Search by business name"), " zzz ");
    await waitFor(() => expect(api.callsTo(`${C}search_providers`).at(-1)?.data).toEqual({ query: "zzz" }));
    // one search for the whole word, not one per key
    expect(api.callsTo(`${C}search_providers`).filter((c) => c.data.query)).toHaveLength(1);
    expect(screen.getByRole("link", { name: /Paws & Claws Grooming/ })).toBeInTheDocument();
    expect(screen.queryByText("Loading…")).not.toBeInTheDocument();
    release();
    expect(await screen.findByRole("heading", { name: "No businesses found" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show all of Surat" }));
    expect(screen.getByLabelText("Search by business name")).toHaveValue("");
    expect(await screen.findByText("1 business found")).toBeInTheDocument();
  });

  it("shows an empty state that resets the filters", async () => {
    signedInParent({
      [`${C}list_categories`]: () => ok([]),
      [`${C}search_providers`]: () => ok({ providers: [], areas: [] }),
    });
    renderWithProviders(<AppRoutes />, { route: "/care" });
    expect(await screen.findByRole("heading", { name: "No businesses found" })).toBeInTheDocument();
    expect(screen.getByText("Try another name, area or category.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show all of Surat" })).toBeInTheDocument();
  });
});

describe("Provider details", () => {
  it("shows the badge with the month verified, hours and the rate card filtered by breed (no services list)", async () => {
    const user = userEvent.setup();
    signedInParent({ [`${C}get_provider`]: () => ok(LISTING) });
    renderWithProviders(<AppRoutes />, { route: `/care/${LISTING.name}` });
    expect(await screen.findByText("Verified by Pyaare Pets")).toBeInTheDocument();
    expect(screen.getByText("since Dec 2026")).toBeInTheDocument();
    expect(screen.queryByText(/reviewed this business's documents|guarantee/)).not.toBeInTheDocument();
    expect(screen.getByText("Adajan, Surat · Grooming")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Services" })).not.toBeInTheDocument();
    expect(screen.getByText("10 am – 8 pm")).toBeInTheDocument();
    const card = screen.getByRole("heading", { name: "Rate card" }).closest("div")!;
    expect(card).toHaveTextContent("All breeds₹450");
    expect(card).toHaveTextContent("Golden Retriever₹900");
    await user.selectOptions(screen.getByLabelText("Your pet's breed"), "Golden Retriever");
    expect(card).toHaveTextContent("Golden Retriever₹900");
  });

  it("sends an enquiry over REST with the chosen sharing", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      [`${C}get_provider`]: () => ok(LISTING),
      "GET Pet": () => data([PET]),
      "POST Service Enquiry": () => data({ name: "ENQ-1" }),
    });
    renderWithProviders(<AppRoutes />, { route: `/care/${LISTING.name}` });
    await user.click(await screen.findByRole("button", { name: "Send enquiry" }));
    await user.click(await screen.findByRole("button", { name: "Send enquiry" }));
    expect(screen.getByLabelText("Message")).toHaveAccessibleDescription("Write a message to the business (at least 5 characters).");
    await user.type(screen.getByLabelText("Message"), "Milo needs a full groom.");
    await user.click(screen.getByRole("switch", { name: "Vaccinations" }));
    await user.click(screen.getByRole("button", { name: "Send enquiry" }));
    await waitFor(() => expect(api.callsTo("POST Service Enquiry")).toHaveLength(1));
    expect(api.callsTo("POST Service Enquiry")[0].data).toEqual({
      service_provider: LISTING.name,
      pet: PET.name,
      service: "Full groom",
      message: "Milo needs a full groom.",
      preferred_time: null,
      share_age: 1,
      share_vaccinations: 1,
      share_allergies: 0,
      share_phone: 0,
    });
    expect(await screen.findByText(/Enquiry sent to Paws & Claws Grooming/)).toBeInTheDocument();
  });

  it("reports a listing", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      [`${C}get_provider`]: () => ok(LISTING),
      "pyaarepets.api.support.report_listing": () => ok({ name: "ISS-1" }),
    });
    renderWithProviders(<AppRoutes />, { route: `/care/${LISTING.name}` });
    await user.click(await screen.findByRole("button", { name: "Report this listing" }));
    await user.type(screen.getByLabelText("What happened?"), "Prices shown are not what they charge.");
    await user.click(screen.getByRole("button", { name: "Send report" }));
    await waitFor(() =>
      expect(api.callsTo("pyaarepets.api.support.report_listing")[0]?.data).toEqual({
        service_provider: LISTING.name,
        reason: "Misleading information",
        details: "Prices shown are not what they charge.",
      }),
    );
  });
});

describe("Enquiries and appointments", () => {
  const enquiry = {
    name: "ENQ-1",
    service_provider: LISTING.name,
    provider_name: "Paws & Claws Grooming",
    service: "Full groom",
    pet: PET.name,
    pet_name: "Milo",
    status: "Appointment Proposed",
    provider_reply: "We can hand-dry him.",
    appointment_on: "2026-12-07 10:30:00",
    creation: "2026-12-01 10:00:00",
  };

  it("lists enquiries over REST and confirms a proposed appointment", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      "GET Service Enquiry": () => data([enquiry]),
      [`${C}update_enquiry`]: () => ok({ ...enquiry, status: "Confirmed" }),
    });
    renderWithProviders(<AppRoutes />, { route: "/enquiries" });
    expect(await screen.findByText("“We can hand-dry him.”")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(api.callsTo(`${C}update_enquiry`)[0]?.data).toEqual({ name: "ENQ-1", action: "confirm" }));
  });

  it("appointments tab hides enquiries without an appointment", async () => {
    const user = userEvent.setup();
    signedInParent({ "GET Service Enquiry": () => data([{ ...enquiry, status: "Submitted", appointment_on: null }]) });
    renderWithProviders(<AppRoutes />, { route: "/enquiries" });
    expect(await screen.findByText("Paws & Claws Grooming")).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Appointments" }));
    expect(await screen.findByRole("heading", { name: "No appointments yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Appointments" })).toHaveAttribute("aria-current", "page");
  });
});
