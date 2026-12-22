import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { renderWithProviders } from "@/test/render";
import { data, ok, signedInParent, signedInProvider } from "@/test/frappe-mock";
import { LISTING } from "@/test/fixtures";
import { addDays, addMonths, formatMonth, todayISO } from "@/lib/format";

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
  share_vaccinations: 0,
  share_allergies: 0,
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

const row = (name: string, pet_name: string, appointment_on: string | null, status = "Confirmed") => ({
  name,
  pet_name,
  parent_name: "Riya Shah",
  species: "Dog",
  breed: "Beagle",
  service: "Full groom",
  status,
  received: `${addDays(todayISO(), -1)} 09:00:00`,
  appointment_on,
});
const at = (days: number) => `${addDays(todayISO(), days)} 10:30:00`;
const hoursAgo = (h: number) => {
  const d = new Date(Date.now() - h * 3_600_000);
  return `${todayISO(d)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:00`;
};
const DASHBOARD = {
  today: {
    appointments: [row("ENQ-today", "Simba", at(0))],
    new: 1,
    waiting: [{ ...row("ENQ-wait", "Max", null, "Submitted"), received: hoursAgo(5) }],
  },
  month: { enquiries: 12, appointments: 7, completed: 5, no_shows: 1, declined: 2, cancelled: 1, converted: 7 },
  last_month: { enquiries: 8, appointments: 7, completed: 6, no_shows: 0, declined: 0, cancelled: 0, converted: 5 },
  top_services: [
    { label: "Full groom", enquiries: 8, appointments: 5 },
    { label: "Bath", enquiries: 4, appointments: 2 },
  ],
  upcoming: [row("ENQ-1", "Luna", at(1)), row("ENQ-6", "Max", at(6)), row("ENQ-20", "Coco", at(20))],
};

describe("Approved business", () => {
  it("dashboard shows today, this month against last month, upcoming and the listing, without the verified badge", async () => {
    const today = todayISO();
    const api = signedInProvider(
      {
        [`GET ${SP}`]: () => data(business({ status: "Approved", hours: [] })),
        [`${B}get_business_dashboard`]: () => ok(DASHBOARD),
      },
      LISTING.name,
    );
    renderWithProviders(<AppRoutes />, { route: "/business" });
    expect(await screen.findByRole("heading", { name: `This month (${formatMonth(today)})` })).toBeInTheDocument();
    expect(screen.queryByText(/Verified/)).not.toBeInTheDocument();
    // Today starts with what needs an answer; every number opens the matching Inbox list.
    expect(screen.getByRole("link", { name: /Appointments\s*1/ })).toHaveAttribute("href", "/business/enquiries?tab=appointments");
    expect(screen.getByRole("link", { name: /New today\s*1/ })).toHaveAttribute("href", "/business/enquiries?received=today");
    expect(screen.getByRole("link", { name: /Waiting for your reply\s*1/ })).toHaveAttribute("href", "/business/enquiries?status=Submitted");
    const todayLinks = within(screen.getByRole("heading", { name: "Today" }).closest("section")!).getAllByRole("link");
    expect(todayLinks[0]).toHaveTextContent("Waiting for your reply");
    const todays = screen.getByRole("list", { name: "Today's appointments" });
    expect(within(todays).getByRole("link")).toHaveTextContent("Simba (Beagle) · Full groom · Riya Shah");
    expect(within(todays).getByRole("link")).toHaveAttribute("href", "/business/enquiries?tab=appointments&enquiry=ENQ-today");
    expect(within(screen.getByRole("list", { name: "Reply soon" })).getByRole("link")).toHaveTextContent(/asked \d+ h ago/);
    // This month, with the change against last month.
    expect(screen.getByRole("link", { name: /Enquiries\s*12/ })).toHaveAttribute("href", "/business/reports");
    expect(screen.getByLabelText(`up 4 on ${formatMonth(addMonths(today, -1))}`)).toBeInTheDocument();
    expect(screen.getByLabelText(`down 1 on ${formatMonth(addMonths(today, -1))}`)).toBeInTheDocument();
    expect(screen.getByText("7 of 12 enquiries became appointments (58%)")).toBeInTheDocument();
    expect(screen.getByText("No-shows 1 · Declined 2 · Cancelled 1")).toBeInTheDocument();
    expect(screen.getByText("Most asked for: Full groom 8 · Bath 4")).toBeInTheDocument();
    // Your listing.
    expect(screen.getByText("Listing live · accepting enquiries")).toBeInTheDocument();
    expect(screen.getByText("To do: Add opening hours")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Edit listing/ })).toHaveAttribute("href", "/business/listing");
    expect(api.callsTo(`${B}get_business_dashboard`)).toHaveLength(1); // one request for the whole dashboard
  });

  it("upcoming filters tomorrow, the next 7 days or the next 30 days", async () => {
    const user = userEvent.setup();
    signedInProvider(
      { [`GET ${SP}`]: () => data(business({ status: "Approved" })), [`${B}get_business_dashboard`]: () => ok(DASHBOARD) },
      LISTING.name,
    );
    renderWithProviders(<AppRoutes />, { route: "/business" });
    const pets = () => within(screen.getByRole("heading", { name: "Upcoming" }).closest("section")!).queryAllByRole("link").map((l) => l.textContent);
    await screen.findByRole("radio", { name: "Next 7 days", checked: true });
    expect(pets()).toEqual([expect.stringContaining("Luna"), expect.stringContaining("Max")]);
    await user.click(screen.getByRole("radio", { name: "Tomorrow" }));
    expect(pets()).toEqual([expect.stringContaining("Luna")]);
    await user.click(screen.getByRole("radio", { name: "Next 30 days" }));
    expect(pets()).toHaveLength(3);
  });

  it("dashboard of a new business says where enquiries come from and shows empty lists", async () => {
    const user = userEvent.setup();
    const zero = { enquiries: 0, appointments: 0, completed: 0, no_shows: 0, declined: 0, cancelled: 0, converted: 0 };
    signedInProvider(
      {
        [`GET ${SP}`]: () => data(business({ status: "Approved", accepting_enquiries: 0 })),
        [`${B}get_business_dashboard`]: () => ok({ today: { appointments: [], new: 0, waiting: [] }, month: zero, last_month: zero, top_services: [], upcoming: [] }),
      },
      LISTING.name,
    );
    renderWithProviders(<AppRoutes />, { route: "/business" });
    expect(await screen.findByText("Nothing today.")).toBeInTheDocument();
    expect(screen.getByText(/No enquiries this month yet\. Parents find you in Find care/)).toBeInTheDocument();
    expect(screen.queryByText(/▲|▼/)).not.toBeInTheDocument();
    expect(screen.getByText("No appointments in the next 7 days.")).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Tomorrow" }));
    expect(screen.getByText("No appointments tomorrow.")).toBeInTheDocument();
    expect(screen.getByText("Listing live · not accepting new enquiries")).toBeInTheDocument();
  });

  it("enquiry shows labelled sections and what's next, replies and proposes a time, and saves the private note over REST", async () => {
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
    expect(screen.getAllByText("Needs your reply")).toHaveLength(2); // list and detail
    expect(within(screen.getByRole("region", { name: "What's next" })).getByText("Riya is waiting for your reply. Reply or propose a time.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Request" })).toBeInTheDocument();
    expect(screen.getByText("Riya's message")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Pet (shared by Riya)" })).toBeInTheDocument();
    expect(screen.getByText("Health records not shared")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Send reply" }));
    expect(screen.getByText("Write a reply first.")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Message"), "We can hand-dry him.");
    await user.click(screen.getByRole("button", { name: "Send reply" }));
    await waitFor(() => expect(screen.getByLabelText("Message")).toHaveValue(""));

    await user.click(screen.getByRole("tab", { name: "Propose an appointment" }));
    await user.click(screen.getByRole("button", { name: "Send proposed time" }));
    expect(screen.getByText("Choose a date and time to propose.")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Date & time"), "2026-12-07T10:30");
    await user.click(screen.getByRole("button", { name: "Send proposed time" }));
    await waitFor(() => expect(screen.getByLabelText("Date & time")).toHaveValue(""));

    await user.type(screen.getByLabelText("Private note"), "Prefers towel dry");
    await user.click(screen.getByRole("button", { name: "Save note" }));
    await waitFor(() => expect(api.callsTo("PUT Service Enquiry/ENQ-Submitted")[0]?.data).toEqual({ internal_note: "Prefers towel dry" }));
    expect(api.callsTo("pyaarepets.api.care.update_enquiry").map((c) => c.data)).toEqual([
      { name: "ENQ-Submitted", action: "reply", reply: "We can hand-dry him.", appointment_on: null },
      { name: "ENQ-Submitted", action: "propose", reply: null, appointment_on: "2026-12-07 10:30:00" },
    ]);
  });

  it("declines only after confirming", async () => {
    const user = userEvent.setup();
    const api = signedInProvider(
      {
        [`${B}list_business_enquiries`]: () => ok([enquiry("Responded")]),
        "pyaarepets.api.care.update_enquiry": () => ok(enquiry("Declined")),
      },
      LISTING.name,
    );
    renderWithProviders(<AppRoutes />, { route: "/business/enquiries" });
    expect(await screen.findByText("You replied. Propose a time when you're ready, or wait for Riya.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Decline this enquiry" }));
    const sheet = screen.getByRole("dialog", { name: "Decline Riya's enquiry?" });
    expect(sheet).toHaveTextContent("Riya will be told you can't take it.");
    await user.click(within(sheet).getByRole("button", { name: "Keep" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.callsTo("pyaarepets.api.care.update_enquiry")).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Decline this enquiry" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Decline" }));
    await waitFor(() => expect(api.callsTo("pyaarepets.api.care.update_enquiry")[0]?.data).toMatchObject({ action: "decline" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("says what's next for every other status, in the business's words", async () => {
    const statuses = ["Appointment Proposed", "Completed", "No Show", "Declined", "Cancelled"] as const;
    for (const status of statuses) {
      signedInProvider({ [`${B}list_business_enquiries`]: () => ok([{ ...enquiry(status), appointment_on: "2026-12-07 10:30:00" }]) }, LISTING.name);
      const { unmount } = renderWithProviders(<AppRoutes />, { route: "/business/enquiries" });
      const next = await screen.findByRole("region", { name: "What's next" });
      expect(next).toHaveTextContent(
        {
          "Appointment Proposed": /You proposed .+\. Waiting for Riya to accept\./,
          Completed: /Visit completed on /,
          "No Show": /Riya didn't turn up on /,
          Declined: /You declined this enquiry\./,
          Cancelled: /Riya cancelled this enquiry\./,
        }[status],
      );
      expect(screen.getAllByText({ "Appointment Proposed": "Waiting for parent", Completed: "Completed", "No Show": "Didn't turn up", Declined: "Declined", Cancelled: "Cancelled by parent" }[status]).length).toBeGreaterThan(0);
      expect(screen.queryByRole("heading", { name: "Your response" })).toBe(status === "Appointment Proposed" ? screen.getByRole("heading", { name: "Your response" }) : null);
      unmount();
    }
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
    expect(screen.getByRole("region", { name: "What's next" })).toHaveTextContent(/Appointment on .+\. After the visit, tell us how it went\./);
    expect(screen.getByRole("button", { name: "Didn't turn up" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Completed" }));
    await waitFor(() => expect(api.callsTo("pyaarepets.api.care.update_enquiry")[0]?.data).toMatchObject({ action: "complete" }));
  });

  it("a dashboard link narrows the Inbox list, and Show all brings everything back", async () => {
    const user = userEvent.setup();
    signedInProvider(
      { [`${B}list_business_enquiries`]: () => ok([enquiry("Submitted"), { ...enquiry("Responded"), pet_name: "Coco" }]) },
      LISTING.name,
    );
    renderWithProviders(<AppRoutes />, { route: "/business/enquiries?status=Submitted" });
    expect(await screen.findByText("Needs your reply", { selector: "span.font-semibold" })).toBeInTheDocument();
    const list = () => within(screen.getByRole("list", { name: "Enquiries" })).getAllByRole("button");
    expect(list()).toHaveLength(1);
    await user.click(screen.getByRole("link", { name: "Show all" }));
    expect(list()).toHaveLength(2);
  });

  it("received=today shows today's enquiries, with an empty state when there are none", async () => {
    signedInProvider({ [`${B}list_business_enquiries`]: () => ok([enquiry("Submitted")]) }, LISTING.name);
    renderWithProviders(<AppRoutes />, { route: "/business/enquiries?received=today" });
    expect(await screen.findByRole("heading", { name: "No matching enquiries" })).toBeInTheDocument();
    expect(screen.getByText('Nothing is "Received today" right now.')).toBeInTheDocument();
  });

  it("?enquiry= opens that enquiry", async () => {
    signedInProvider(
      { [`${B}list_business_enquiries`]: () => ok([enquiry("Submitted"), { ...enquiry("Responded"), pet_name: "Coco" }]) },
      LISTING.name,
    );
    renderWithProviders(<AppRoutes />, { route: "/business/enquiries?enquiry=ENQ-Responded" });
    expect(await screen.findByRole("heading", { name: "Riya Shah · Coco" })).toBeInTheDocument();
  });

  it("says the pet has no shared records yet when the parent shared them but none are recorded", async () => {
    signedInProvider(
      { [`${B}list_business_enquiries`]: () => ok([{ ...enquiry("Submitted"), share_vaccinations: 1 }]) },
      LISTING.name,
    );
    renderWithProviders(<AppRoutes />, { route: "/business/enquiries" });
    expect(await screen.findByText("Milo has no vaccinations or allergies recorded yet.")).toBeInTheDocument();
    expect(screen.queryByText("Health records not shared")).not.toBeInTheDocument();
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
