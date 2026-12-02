import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { renderWithProviders } from "@/test/render";
import { ok, signedInParent } from "@/test/frappe-mock";
import { LISTING } from "@/test/fixtures";

const B = "pyaarepets.api.provider.";
const CATEGORIES = { "pyaarepets.api.care.list_categories": () => ok([{ name: "Grooming", category_name: "Grooming" }]) };
const evidence = (file: string | null) =>
  ["Owner identity", "Address proof"].map((evidence_name, i) => ({ name: `ev${i}`, evidence_name, file, review_status: "Pending", reviewer_note: null }));
const business = (overrides = {}) => ({
  ...LISTING,
  status: "Draft",
  email: null,
  address: null,
  state: "Gujarat",
  pincode: null,
  submitted_on: null,
  renewal_due_on: null,
  decision_reason_code: null,
  decision_note: null,
  missing_evidence: ["Address proof", "Owner identity"],
  evidence: evidence(null),
  history: [],
  ...overrides,
});
const enquiry = (status: string) => ({
  name: `ENQ-${status}`,
  pet: "PET-1",
  service_name: "Full groom",
  message: "Milo needs a full groom.",
  preferred_time: "Saturday",
  status,
  provider_reply: null,
  internal_note: null,
  appointment_on: status === "Confirmed" ? "2026-12-07 10:30:00" : null,
  creation: "2026-12-01 10:00:00",
  shared: { pet_name: "Milo", species: "Dog", breed: "Golden Retriever", parent_name: "Riya Shah", date_of_birth: null, phone: null, records: [] },
});

describe("Business application (PR-01 to PR-05)", () => {
  it("starts an application from the business form", async () => {
    const user = userEvent.setup();
    const api = signedInParent({ ...CATEGORIES, [`${B}get_my_business`]: () => ok(null), [`${B}save_business`]: () => ok(business()) });
    renderWithProviders(<AppRoutes />, { route: "/business" });
    await user.click(await screen.findByRole("button", { name: "Start application" }));
    expect(screen.getByLabelText("Business name")).toHaveAccessibleDescription("Add your business name");
    await user.type(screen.getByLabelText("Business name"), "Tails Up Pet Spa");
    await user.selectOptions(screen.getByLabelText("Category"), "Grooming");
    await user.type(screen.getByLabelText("Phone"), "98250 00001");
    await user.type(screen.getByLabelText("Area"), "Piplod");
    await user.click(screen.getByRole("button", { name: "Start application" }));
    await waitFor(() => expect(api.callsTo(`${B}save_business`)).toHaveLength(1));
    expect(api.callsTo(`${B}save_business`)[0].data).toMatchObject({
      business_name: "Tails Up Pet Spa",
      category: "Grooming",
      phone: "+919825000001",
      area: "Piplod",
      state: "Gujarat",
    });
    expect(await screen.findByRole("heading", { name: "Grooming checklist" })).toBeInTheDocument();
  });

  it("keeps Submit disabled until every required document is uploaded", async () => {
    signedInParent({ ...CATEGORIES, [`${B}get_my_business`]: () => ok(business()) });
    renderWithProviders(<AppRoutes />, { route: "/business" });
    expect(await screen.findByRole("button", { name: "Submit for review" })).toBeDisabled();
    expect(screen.getByText("Upload these first: Address proof, Owner identity.")).toBeInTheDocument();
    expect(screen.getByLabelText("Upload Owner identity")).toBeInTheDocument();
  });

  it("submits a complete application and shows the verifier's request", async () => {
    const user = userEvent.setup();
    const ready = business({ missing_evidence: [], evidence: evidence("/private/files/x.pdf") });
    const api = signedInParent({
      ...CATEGORIES,
      [`${B}get_my_business`]: () => ok(ready),
      [`${B}submit_application`]: () => ok({ ...ready, status: "Submitted", submitted_on: "2026-12-02 10:00:00" }),
    });
    renderWithProviders(<AppRoutes />, { route: "/business" });
    await user.click(await screen.findByRole("button", { name: "Submit for review" }));
    await waitFor(() => expect(api.callsTo(`${B}submit_application`)).toHaveLength(1));
    expect(await screen.findByText(/Typical review time: 3 working days/)).toBeInTheDocument();
  });

  it("shows a more-information request with the reason", async () => {
    signedInParent({
      ...CATEGORIES,
      [`${B}get_my_business`]: () =>
        ok(
          business({
            status: "More Info Needed",
            decision_note: "Upload an address proof dated within 3 months.",
            history: [{ status: "More Info Needed", reason_code: "DOCUMENT_EXPIRED", note: "Upload an address proof dated within 3 months.", changed_on: "2026-11-27 10:00:00" }],
          }),
        ),
    });
    renderWithProviders(<AppRoutes />, { route: "/business" });
    const request = (await screen.findByText(/We need one more thing/)).closest("[role=status]");
    expect(request).toHaveTextContent("Upload an address proof dated within 3 months.");
    expect(screen.getByText(/DOCUMENT_EXPIRED/)).toBeInTheDocument();
  });
});

describe("Approved business (PR-06 to PR-10)", () => {
  it("dashboard shows the badge, counters and upcoming appointments", async () => {
    signedInParent({
      [`${B}get_my_business`]: () => ok(business({ status: "Approved", renewal_due_on: "2027-11-12" })),
      [`${B}list_business_enquiries`]: () => ok([enquiry("Submitted"), enquiry("Confirmed")]),
    });
    renderWithProviders(<AppRoutes />, { route: "/business" });
    expect(await screen.findByText(/Verified · reviewed 12 Nov 2026/)).toBeInTheDocument();
    expect(screen.getByText(/renewal due 12 Nov 2027/)).toBeInTheDocument();
    expect(await screen.findByText("Milo · Full groom")).toBeInTheDocument();
  });

  it("replies to an enquiry, proposes a time and saves an internal note", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      [`${B}list_business_enquiries`]: () => ok([enquiry("Submitted")]),
      [`${B}update_business_enquiry`]: () => ok(enquiry("Responded")),
      [`${B}set_internal_note`]: () => ok({ ok: true }),
    });
    renderWithProviders(<AppRoutes />, { route: "/business/enquiries" });
    expect(await screen.findByText("1 awaiting your reply")).toBeInTheDocument();
    expect(screen.getByText("Health records not shared")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Send reply" }));
    expect(screen.getByText("Write a reply first.")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Reply"), "We can hand-dry him.");
    await user.click(screen.getByRole("button", { name: "Send reply" }));
    await user.type(screen.getByLabelText("Propose a time (optional)"), "2026-12-07T10:30");
    await user.click(screen.getByRole("button", { name: "Propose time" }));
    await user.type(screen.getByLabelText("Internal note"), "Prefers towel dry");
    await user.click(screen.getByRole("button", { name: "Save note" }));
    await waitFor(() => expect(api.callsTo(`${B}set_internal_note`)).toHaveLength(1));
    expect(api.callsTo(`${B}update_business_enquiry`).map((c) => c.data)).toEqual([
      { name: "ENQ-Submitted", action: "reply", reply: "We can hand-dry him.", appointment_on: null },
      { name: "ENQ-Submitted", action: "propose", reply: null, appointment_on: "2026-12-07 10:30:00" },
    ]);
  });

  it("completes a confirmed appointment", async () => {
    const user = userEvent.setup();
    const api = signedInParent({
      [`${B}list_business_enquiries`]: () => ok([enquiry("Confirmed")]),
      [`${B}update_business_enquiry`]: () => ok(enquiry("Completed")),
    });
    renderWithProviders(<AppRoutes />, { route: "/business/enquiries" });
    await user.click(await screen.findByRole("tab", { name: "Appointments" }));
    await user.click(screen.getByRole("button", { name: "Mark completed" }));
    await waitFor(() => expect(api.callsTo(`${B}update_business_enquiry`)[0]?.data).toMatchObject({ action: "complete" }));
  });

  it("saves services and opening hours from the listing page", async () => {
    const user = userEvent.setup();
    const approved = business({ status: "Approved" });
    const api = signedInParent({
      ...CATEGORIES,
      [`${B}get_my_business`]: () => ok(approved),
      [`${B}save_services`]: () => ok(approved),
      [`${B}save_hours`]: () => ok(approved),
    });
    renderWithProviders(<AppRoutes />, { route: "/business/listing" });
    expect(await screen.findByLabelText("Category")).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Add service" }));
    await user.click(screen.getByRole("button", { name: "Save services" }));
    expect(screen.getByText("Each service needs a name and a valid price range.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove service 2" }));
    await user.click(screen.getByRole("button", { name: "Save services" }));
    await waitFor(() => expect(api.callsTo(`${B}save_services`)).toHaveLength(1));
    expect(await screen.findByText("Services saved.")).toBeInTheDocument();

    await user.click(screen.getAllByRole("checkbox", { name: "Closed" })[6]);
    await user.click(screen.getByRole("button", { name: "Save hours" }));
    await waitFor(() => expect(api.callsTo(`${B}save_hours`)).toHaveLength(1));
    const hours = api.callsTo(`${B}save_hours`)[0].data.hours as { day: string; is_closed: number }[];
    expect(hours).toHaveLength(7);
    expect(hours[6]).toMatchObject({ day: "Sunday", is_closed: 1 });
  });
});
