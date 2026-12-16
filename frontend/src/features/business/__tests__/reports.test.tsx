import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "@/App";
import { presetRange } from "@/features/business/report";
import { renderWithProviders } from "@/test/render";
import { data, frappeError, ok, signedInProvider } from "@/test/frappe-mock";
import { LISTING } from "@/test/fixtures";

const REPORT = "pyaarepets.api.provider.get_business_report";
const row = (i: number, overrides = {}) => ({
  name: `ENQ-${i}`,
  pet_name: `Pet ${i}`,
  parent_name: "Riya Shah",
  species: "Dog",
  breed: "Beagle",
  service: "Full groom",
  status: "Completed",
  received: "2026-12-02 09:00:00",
  appointment_on: "2026-12-03 10:30:00",
  ...overrides,
});
const report = (rows = [row(1), row(2, { status: "Submitted", appointment_on: null, breed: null })]) => ({
  summary: { enquiries: 12, appointments: 7, completed: 5, no_shows: 1, declined: 2, cancelled: 1, converted: 7 },
  by_month: [{ month: "2026-12", enquiries: 12, appointments: 7, completed: 5, no_shows: 1 }],
  by_service: [{ label: "Full groom", enquiries: 9, appointments: 6 }],
  by_breed: [
    { label: "Beagle (Dog)", enquiries: 8, appointments: 5 },
    { label: "Not given", enquiries: 4, appointments: 2 },
  ],
  rows,
  options: { status: ["Completed", "Submitted"], service: ["Full groom"], species: ["Dog"], breed: ["Beagle", "Not given"] },
});

function setup(handler = () => ok(report())) {
  return signedInProvider(
    { [`GET Service Provider/${LISTING.name}`]: () => data({ ...LISTING, status: "Approved" }), [REPORT]: handler },
    LISTING.name,
  );
}
const lastCall = (api: ReturnType<typeof setup>) => api.callsTo(REPORT).at(-1)?.data;

afterEach(() => vi.restoreAllMocks());

describe("Reports", () => {
  it("opens on this month with the summary, breakdowns and every enquiry linked to the Inbox", async () => {
    const api = setup();
    renderWithProviders(<AppRoutes />, { route: "/business/reports" });
    expect(await screen.findByRole("heading", { name: "Summary" })).toBeInTheDocument();
    expect(lastCall(api)).toEqual(presetRange("this_month"));
    expect(screen.getByText("Paws & Claws Grooming")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Reports" })[0]).toHaveAttribute("aria-current", "page");
    expect(screen.getByText("58%")).toBeInTheDocument();
    expect(screen.getByText("7 of 12 enquiries became appointments.")).toBeInTheDocument();
    const month = screen.getByRole("heading", { name: "By month" }).closest("section")!;
    expect(within(month).getByRole("row", { name: /Dec 2026 12 7 5 1/ })).toBeInTheDocument();
    expect(within(screen.getByRole("heading", { name: "By breed" }).closest("section")!).getByText("Not given")).toBeInTheDocument();
    const all = screen.getByRole("heading", { name: "All enquiries" }).closest("section")!;
    expect(within(all).getAllByRole("row")).toHaveLength(3);
    expect(within(all).getAllByRole("link")[1]).toHaveAttribute("href", "/business/enquiries?enquiry=ENQ-2");
    expect(within(all).getByText("Needs your reply")).toBeInTheDocument();
  });

  it("changes the period with a preset or custom dates, and refuses a start after the end", async () => {
    const user = userEvent.setup();
    const api = setup();
    renderWithProviders(<AppRoutes />, { route: "/business/reports" });
    await screen.findByRole("heading", { name: "Summary" });
    await user.click(screen.getByRole("radio", { name: "Last month" }));
    await waitFor(() => expect(lastCall(api)).toEqual(presetRange("last_month")));
    await user.click(screen.getByRole("radio", { name: "Custom" }));
    const from = screen.getByLabelText("From");
    await user.clear(from);
    await user.type(from, "2026-11-05");
    await waitFor(() => expect(lastCall(api)).toEqual({ from_date: "2026-11-05", to_date: presetRange("this_month").to_date }));
    const calls = api.callsTo(REPORT).length;
    await user.clear(from);
    await user.type(from, "2030-01-01");
    expect(screen.getByText("The start date must be on or before the end date.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Summary" })).not.toBeInTheDocument();
    expect(api.callsTo(REPORT).length).toBe(calls);
  });

  it("narrows by status, service, species and breed, and clears the filters", async () => {
    const user = userEvent.setup();
    const api = setup();
    renderWithProviders(<AppRoutes />, { route: "/business/reports" });
    await screen.findByRole("heading", { name: "Summary" });
    expect(within(screen.getByLabelText("Status")).getByRole("option", { name: "Needs your reply" })).toHaveValue("Submitted");
    await user.selectOptions(screen.getByLabelText("Status"), "Submitted");
    await user.selectOptions(screen.getByLabelText("Breed"), "Not given");
    await waitFor(() => expect(lastCall(api)).toMatchObject({ status: "Submitted", breed: "Not given" }));
    await user.selectOptions(screen.getByLabelText("Service"), "Full groom");
    await user.selectOptions(screen.getByLabelText("Species"), "Dog");
    await waitFor(() => expect(lastCall(api)).toMatchObject({ service: "Full groom", species: "Dog" }));
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(lastCall(api)).toEqual(presetRange("this_month")));
  });

  it("shows an empty state that clears the filters", async () => {
    const user = userEvent.setup();
    const api = setup(() => ok(report([])));
    renderWithProviders(<AppRoutes />, { route: "/business/reports" });
    expect(await screen.findByRole("heading", { name: "No enquiries match these filters" })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Service"), "Full groom");
    const buttons = await screen.findAllByRole("button", { name: "Clear filters" });
    await user.click(buttons.at(-1)!);
    await waitFor(() => expect(lastCall(api)).toEqual(presetRange("this_month")));
  });

  it("downloads the rows as CSV", async () => {
    const user = userEvent.setup();
    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((b: Blob) => (blobs.push(b), "blob:report"));
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    setup();
    renderWithProviders(<AppRoutes />, { route: "/business/reports" });
    await user.click(await screen.findByRole("button", { name: "Download CSV" }));
    expect(click).toHaveBeenCalledTimes(1);
    const text = await new Promise<string>((done) => {
      const reader = new FileReader();
      reader.onload = () => done(String(reader.result));
      reader.readAsText(blobs[0]);
    });
    expect(text.split("\n")[0]).toBe("Received,Parent,Pet,Species,Breed,Service,Status,Appointment");
    expect(text).toContain("Riya Shah,Pet 1,Dog,Beagle,Full groom,Completed");
  });

  it("shows 50 enquiries at a time", async () => {
    const user = userEvent.setup();
    setup(() => ok(report(Array.from({ length: 60 }, (_, i) => row(i)))));
    renderWithProviders(<AppRoutes />, { route: "/business/reports" });
    const all = (await screen.findByRole("heading", { name: "All enquiries" })).closest("section")!;
    expect(within(all).getAllByRole("row")).toHaveLength(51);
    await user.click(screen.getByRole("button", { name: "Show more" }));
    expect(within(all).getAllByRole("row")).toHaveLength(61);
    expect(screen.queryByRole("button", { name: "Show more" })).not.toBeInTheDocument();
  });

  it("shows the server's error", async () => {
    setup(() => frappeError(417, "The start date must be on or before the end date."));
    renderWithProviders(<AppRoutes />, { route: "/business/reports" });
    expect(await screen.findByText("The start date must be on or before the end date.")).toBeInTheDocument();
  });
});
