import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { renderWithProviders } from "@/test/render";
import { ok, signedInParent } from "@/test/frappe-mock";
import { LISTING, PET } from "@/test/fixtures";

const C = "pyaarepets.api.care.";
const CATEGORIES = [{ name: "Grooming", category_name: "Grooming", category_name_gu: null }];

describe("Find care (PP-11)", () => {
  it("lists verified providers and filters by category and area", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      [`${C}list_categories`]: () => ok(CATEGORIES),
      [`${C}search_providers`]: () => ok({ providers: [LISTING], areas: ["Adajan", "Vesu"] }),
    });
    renderWithProviders(<AppRoutes />, { route: "/care" });
    expect(await screen.findByText("1 verified result")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Paws & Claws Grooming/ })).toHaveTextContent("Verified · reviewed 12 Nov 2026");
    expect(screen.getByText("₹450–₹900 indicative")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Grooming" }));
    await user.selectOptions(screen.getByLabelText("Area"), "Vesu");
    await waitFor(() => expect(api.callsTo(`${C}search_providers`).at(-1)?.data).toEqual({ category: "Grooming", area: "Vesu" }));
  });

  it("shows an empty state that resets the filters", async () => {
    signedInParent({
      [`${C}list_categories`]: () => ok(CATEGORIES),
      [`${C}search_providers`]: () => ok({ providers: [], areas: [] }),
    });
    renderWithProviders(<AppRoutes />, { route: "/care" });
    expect(await screen.findByRole("heading", { name: "No verified providers here yet" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show all of Surat" })).toBeInTheDocument();
  });
});

describe("Provider details and enquiry (PP-12/13)", () => {
  it("shows the badge scope, services and hours, and sends an enquiry with chosen sharing", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      [`${C}get_provider`]: () => ok(LISTING),
      "pyaarepets.api.pets.list_pets": () => ok([PET]),
      [`${C}send_enquiry`]: () => ok({ name: "ENQ-1" }),
    });
    renderWithProviders(<AppRoutes />, { route: `/care/${LISTING.name}` });
    expect(await screen.findByText("Business registration and premises reviewed")).toBeInTheDocument();
    expect(screen.getByText("Full groom")).toBeInTheDocument();
    expect(screen.getByText("10 am – 8 pm")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Send enquiry" }));
    await user.click(await screen.findByRole("button", { name: "Send enquiry" }));
    expect(screen.getByLabelText("Message")).toHaveAccessibleDescription("Write a short message to the provider.");
    await user.type(screen.getByLabelText("Message"), "Milo needs a full groom.");
    await user.click(screen.getByRole("switch", { name: "Vaccinations" }));
    await user.click(screen.getByRole("button", { name: "Send enquiry" }));
    await waitFor(() => expect(api.callsTo(`${C}send_enquiry`)).toHaveLength(1));
    expect(api.callsTo(`${C}send_enquiry`)[0].data).toEqual({
      service_provider: LISTING.name,
      pet: PET.name,
      service_name: "Full groom",
      message: "Milo needs a full groom.",
      preferred_time: null,
      share_age: true,
      share_vaccinations: true,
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

describe("Enquiries and appointments (PP-14/15)", () => {
  const enquiry = {
    name: "ENQ-1",
    service_provider: LISTING.name,
    provider_name: "Paws & Claws Grooming",
    service_name: "Full groom",
    pet: PET.name,
    pet_name: "Milo",
    message: "Milo needs a full groom.",
    preferred_time: null,
    status: "Appointment Proposed",
    provider_reply: "We can hand-dry him.",
    appointment_on: "2026-12-07 10:30:00",
    creation: "2026-12-01 10:00:00",
  };

  it("shows the reply and confirms a proposed appointment", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      [`${C}list_my_enquiries`]: () => ok([enquiry]),
      [`${C}update_my_enquiry`]: () => ok({ ...enquiry, status: "Confirmed" }),
    });
    renderWithProviders(<AppRoutes />, { route: "/enquiries" });
    expect(await screen.findByText("“We can hand-dry him.”")).toBeInTheDocument();
    expect(screen.getByText("Appointment Proposed")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(api.callsTo(`${C}update_my_enquiry`)[0]?.data).toEqual({ name: "ENQ-1", action: "confirm" }));
  });

  it("appointments tab hides enquiries without an appointment", async () => {
    const user = userEvent.setup();
    signedInParent({ [`${C}list_my_enquiries`]: () => ok([{ ...enquiry, status: "Submitted", appointment_on: null }]) });
    renderWithProviders(<AppRoutes />, { route: "/enquiries" });
    expect(await screen.findByText("Paws & Claws Grooming")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Appointments" }));
    expect(screen.getByRole("heading", { name: "No appointments yet" })).toBeInTheDocument();
  });
});
