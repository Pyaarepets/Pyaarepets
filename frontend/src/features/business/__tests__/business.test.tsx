import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { renderWithProviders } from "@/test/render";
import { data, ok, signedInParent, signedInProvider } from "@/test/frappe-mock";
import { LISTING } from "@/test/fixtures";

const B = "pyaarepets.api.provider.";
const SP = `Service Provider/${LISTING.name}`;
const CATEGORIES = {
  "pyaarepets.api.care.list_categories": () =>
    ok([{ name: "Grooming", category_name_gu: null }, { name: "Boarding", category_name_gu: null }]),
};
const evidence = (file: string | null) =>
  ["Owner identity", "Address proof"].map((evidence_name, i) => ({
    name: `ev${i}`,
    evidence_name,
    file,
    review_status: "Pending",
    reviewer_note: null,
    is_mandatory: 1,
  }));
const business = (overrides = {}) => ({
  ...LISTING,
  categories: [{ service_category: "Grooming" }],
  status: "Draft",
  email: null,
  address: null,
  state: "Gujarat",
  pincode: null,
  submitted_on: null,
  decision_note: null,
  evidence: evidence(null),
  verification_history: [],
  ...overrides,
});
const enquiry = (status: string) => ({
  name: `ENQ-${status}`,
  pet_name: "Milo",
  service: "Full groom",
  message: "Milo needs a full groom.",
  preferred_time: "Saturday",
  status,
  provider_reply: null,
  internal_note: null,
  appointment_on: status === "Confirmed" ? "2026-12-07 10:30:00" : null,
  creation: "2026-12-01 10:00:00",
  shared: { species: "Dog", breed: "Golden Retriever", parent_name: "Riya Shah", date_of_birth: null, phone: null, records: [] },
});

describe("Business application", () => {
  it("a Pet Parent account can't list a business and is told what to do", async () => {
    signedInParent(CATEGORIES);
    renderWithProviders(<AppRoutes />, { route: "/business" });
    expect(
      await screen.findByText(
        'This is a Pet Parent account, so it can\'t list a business. To list one, sign up again with a different email and choose "Pet-care business".',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Start application" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Listing" })).not.toBeInTheDocument();
  });

  it("Listing sends a business with no application yet to the business page", async () => {
    signedInProvider(CATEGORIES, null as unknown as string);
    renderWithProviders(<AppRoutes />, { route: "/business/listing" });
    expect(await screen.findByRole("button", { name: "Start application" })).toBeInTheDocument();
    expect(screen.queryByText("Loading…")).not.toBeInTheDocument();
  });

  it("a phone number that is too short gets its own message", async () => {
    const user = userEvent.setup();
    const api = signedInProvider(CATEGORIES, null as unknown as string);
    renderWithProviders(<AppRoutes />, { route: "/business" });
    await user.type(await screen.findByLabelText("Phone"), "123");
    await user.click(screen.getByRole("button", { name: "Start application" }));
    expect(screen.getByLabelText("Phone")).toHaveAccessibleDescription("Enter a valid phone number with at least 10 digits");
    expect(api.callsTo("POST Service Provider")).toHaveLength(0);
  });

  it("a business account starts its application over REST", async () => {
    const user = userEvent.setup();
    const api = signedInProvider({ ...CATEGORIES, "POST Service Provider": () => data(business()) }, null as unknown as string);
    renderWithProviders(<AppRoutes />, { route: "/business" });
    await user.click(await screen.findByRole("button", { name: "Start application" }));
    expect(screen.getByLabelText("Business name")).toHaveAccessibleDescription("Add your business name");
    await user.type(screen.getByLabelText("Business name"), "Tails Up Pet Spa");
    expect(screen.getByRole("group", { name: "Categories" })).toHaveAccessibleDescription("Choose at least one category");
    await user.click(screen.getByRole("button", { name: "Grooming" }));
    await user.click(screen.getByRole("button", { name: "Boarding" }));
    expect(screen.getByRole("button", { name: "Boarding" })).toHaveAttribute("aria-pressed", "true");
    await user.type(screen.getByLabelText("Phone"), "98250 00001");
    await user.type(screen.getByLabelText("Area"), "Piplod");
    await user.click(screen.getByRole("button", { name: "Start application" }));
    await waitFor(() => expect(api.callsTo("POST Service Provider")).toHaveLength(1));
    expect(api.callsTo("POST Service Provider")[0].data).toMatchObject({
      business_name: "Tails Up Pet Spa",
      categories: [{ service_category: "Grooming" }, { service_category: "Boarding" }],
      phone: "+919825000001",
      area: "Piplod",
      state: "Gujarat",
    });
  });

  it("keeps Submit disabled until every required document is uploaded", async () => {
    signedInProvider({ ...CATEGORIES, [`GET ${SP}`]: () => data(business()) }, LISTING.name);
    renderWithProviders(<AppRoutes />, { route: "/business" });
    expect(await screen.findByRole("button", { name: "Submit for review" })).toBeDisabled();
    expect(screen.getByRole("heading", { name: "Documents to upload" })).toBeInTheDocument();
    expect(screen.getByText("Upload these first: Owner identity, Address proof.")).toBeInTheDocument();
    expect(screen.getByLabelText("Upload Owner identity")).toBeInTheDocument();
  });

  it("submits a complete application", async () => {
    const user = userEvent.setup();
    const ready = business({ evidence: evidence("/private/files/x.pdf") });
    const api = signedInProvider(
      { ...CATEGORIES, [`GET ${SP}`]: () => data(ready), [`${B}submit_application`]: () => ok({ ...ready, status: "Submitted" }) },
      LISTING.name,
    );
    renderWithProviders(<AppRoutes />, { route: "/business" });
    await user.click(await screen.findByRole("button", { name: "Submit for review" }));
    await waitFor(() => expect(api.callsTo(`${B}submit_application`)[0]?.data).toEqual({ name: LISTING.name }));
  });

  it("shows a more-information request with the reason and history", async () => {
    signedInProvider(
      {
        ...CATEGORIES,
        [`GET ${SP}`]: () =>
          data(
            business({
              status: "More Info Needed",
              decision_note: "Upload an address proof dated within 3 months.",
              verification_history: [{ status: "More Info Needed", reason_code: "DOCUMENT_EXPIRED", note: "Upload an address proof dated within 3 months.", changed_on: "2026-11-27 10:00:00" }],
            }),
          ),
      },
      LISTING.name,
    );
    renderWithProviders(<AppRoutes />, { route: "/business" });
    const request = (await screen.findByText(/We need one more thing/)).closest("[role=status]");
    expect(request).toHaveTextContent("Upload an address proof dated within 3 months.");
    expect(screen.getByText(/DOCUMENT_EXPIRED/)).toBeInTheDocument();
  });
});

describe("Approved business", () => {
  it("dashboard shows the badge (no date or renewal), counters and upcoming appointments", async () => {
    signedInProvider(
      {
        [`GET ${SP}`]: () => data(business({ status: "Approved" })),
        [`${B}list_business_enquiries`]: () => ok([enquiry("Submitted"), enquiry("Confirmed")]),
      },
      LISTING.name,
    );
    renderWithProviders(<AppRoutes />, { route: "/business" });
    expect(await screen.findByText("Listing live")).toBeInTheDocument();
    expect(screen.getByText("Verified")).toBeInTheDocument();
    expect(screen.queryByText(/renewal|reviewed \d/i)).not.toBeInTheDocument();
    expect(await screen.findByText("Milo · Full groom")).toBeInTheDocument();
  });

  it("replies, proposes a time and saves the internal note over REST", async () => {
    const user = userEvent.setup();
    const api = signedInProvider(
      {
        [`${B}list_business_enquiries`]: () => ok([enquiry("Submitted")]),
        "pyaarepets.api.care.update_enquiry": () => ok(enquiry("Responded")),
        "PUT Service Enquiry/ENQ-Submitted": () => data(enquiry("Submitted")),
      },
      LISTING.name,
    );
    renderWithProviders(<AppRoutes />, { route: "/business/enquiries" });
    expect(await screen.findByText("1 awaiting your reply")).toBeInTheDocument();
    expect(screen.getByText("Health records not shared")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Send reply" }));
    expect(screen.getByText("Write a reply first.")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Reply"), "We can hand-dry him.");
    await user.click(screen.getByRole("button", { name: "Send reply" }));
    await user.type(screen.getByLabelText("Propose a time (optional)"), "2026-12-07T10:30");
    await user.click(screen.getByRole("button", { name: "Propose time" }));
    // Once sent, the form is empty again and ready for the next reply.
    await waitFor(() => expect(screen.getByLabelText("Propose a time (optional)")).toHaveValue(""));
    expect(screen.getByRole("button", { name: "Send reply" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Internal note"), "Prefers towel dry");
    await user.click(screen.getByRole("button", { name: "Save note" }));
    await waitFor(() => expect(api.callsTo("PUT Service Enquiry/ENQ-Submitted")[0]?.data).toEqual({ internal_note: "Prefers towel dry" }));
    expect(api.callsTo("pyaarepets.api.care.update_enquiry").map((c) => c.data)).toEqual([
      { name: "ENQ-Submitted", action: "reply", reply: "We can hand-dry him.", appointment_on: null },
      { name: "ENQ-Submitted", action: "propose", reply: null, appointment_on: "2026-12-07 10:30:00" },
    ]);
  });

  it("completes a confirmed appointment", async () => {
    const user = userEvent.setup();
    const api = signedInProvider(
      {
        [`${B}list_business_enquiries`]: () => ok([enquiry("Confirmed")]),
        "pyaarepets.api.care.update_enquiry": () => ok(enquiry("Completed")),
      },
      LISTING.name,
    );
    renderWithProviders(<AppRoutes />, { route: "/business/enquiries" });
    await user.click(await screen.findByRole("link", { name: "Appointments" }));
    await user.click(screen.getByRole("button", { name: "Mark completed" }));
    await waitFor(() => expect(api.callsTo("pyaarepets.api.care.update_enquiry")[0]?.data).toMatchObject({ action: "complete" }));
  });

  it("listing saves the rate card (services from the business's categories) and opening hours over REST", async () => {
    const user = userEvent.setup();
    const approved = business({ status: "Approved", categories: [{ service_category: "Grooming" }, { service_category: "Boarding" }] });
    const api = signedInProvider(
      {
        ...CATEGORIES,
        [`GET ${SP}`]: () => data(approved),
        "GET Service": () => data([{ name: "Full groom" }, { name: "Night stay" }]),
        "GET Breed": () => data([{ name: "Golden Retriever", species: "Dog" }, { name: "Indie", species: "Dog" }]),
        [`PUT ${SP}`]: () => data(approved),
      },
      LISTING.name,
    );
    renderWithProviders(<AppRoutes />, { route: "/business/listing" });
    expect(await screen.findByRole("button", { name: "Grooming" })).toBeDisabled();
    expect(screen.getByText("Categories can't change after you apply.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Services" })).not.toBeInTheDocument();
    await waitFor(() =>
      expect(JSON.parse(api.callsTo("GET Service")[0].data.filters as string)).toContainEqual(["category", "in", ["Grooming", "Boarding"]]),
    );

    const rates = screen.getByRole("heading", { name: "Rate card" }).closest("div")!;
    await user.click(await within(rates).findByRole("button", { name: "Add row" }));
    await user.selectOptions(within(rates).getAllByLabelText("Service")[2], "Night stay");
    await user.selectOptions(within(rates).getAllByLabelText("Breed")[2], "Indie");
    await user.type(within(rates).getAllByLabelText("Price")[2], "400");
    await user.click(within(rates).getByRole("button", { name: "Save rate card" }));

    await user.click(screen.getAllByRole("checkbox", { name: "Closed" })[6]);
    await user.click(screen.getByRole("button", { name: "Save opening hours" }));

    await waitFor(() => expect(api.callsTo(`PUT ${SP}`)).toHaveLength(2));
    const [rate, hours] = api.callsTo(`PUT ${SP}`).map((c) => c.data);
    expect((rate.rates as { service: string; breed: string | null; amount: number }[]).at(-1)).toMatchObject({ service: "Night stay", breed: "Indie", amount: 400 });
    expect((hours.hours as { day: string; is_closed: number }[])[6]).toMatchObject({ day: "Sunday", is_closed: 1 });
  });

  it("rate card says when no services exist for the categories, instead of loading forever (regression)", async () => {
    const approved = business({ status: "Approved", categories: [{ service_category: "Grooming" }] });
    signedInProvider(
      { ...CATEGORIES, [`GET ${SP}`]: () => data(approved), "GET Service": () => data([]), "GET Breed": () => data([]) },
      LISTING.name,
    );
    renderWithProviders(<AppRoutes />, { route: "/business/listing" });
    expect(
      await screen.findByText("No services are set up for your categories yet. Contact support and we'll add them."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Loading services…")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add row" })).toBeDisabled();
  });

  it("business details names the browser tab (regression)", async () => {
    const approved = business({ status: "Approved", categories: [{ service_category: "Grooming" }] });
    signedInProvider({ ...CATEGORIES, [`GET ${SP}`]: () => data(approved), "GET Service": () => data([]) }, LISTING.name);
    renderWithProviders(<AppRoutes />, { route: "/business/listing" });
    expect(await screen.findByRole("heading", { level: 1, name: "Business details" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "About your business" })).toBeInTheDocument();
    expect(document.title).toBe("Business details · PyaarePets");
  });
});
