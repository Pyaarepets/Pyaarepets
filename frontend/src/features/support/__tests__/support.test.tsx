import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { renderWithProviders } from "@/test/render";
import { data, frappeError, ok, signedInParent, signedInProvider } from "@/test/frappe-mock";
import { formatDateTime } from "@/lib/format";

const S = "pyaarepets.api.support.";

describe("Help & support", () => {
  it("validates and sends a support case, then lists it", async () => {
    const user = userEvent.setup();
    let cases: unknown[] = [];
    const api = signedInParent({
      [`${S}list_my_cases`]: () => ok(cases),
      [`${S}create_case`]: () => {
        cases = [{ name: "ISS-2026-00001", subject: "Provider not responding", status: "Open", issue_type: "Enquiries", opening_date: "2026-12-02" }];
        return ok(cases[0]);
      },
    });
    renderWithProviders(<AppRoutes />, { route: "/help" });
    expect(await screen.findByText("No cases yet.")).toBeInTheDocument();
    expect(screen.queryByText(/Grievance officer/)).not.toBeInTheDocument();
    expect(screen.queryByText(/card numbers/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(screen.getByLabelText("Subject")).toHaveAccessibleDescription("Add a subject (3 to 140 characters)");
    await user.type(screen.getByLabelText("Subject"), "Provider not responding");
    await user.type(screen.getByLabelText("Message"), "Paws & Claws hasn't replied for 2 days.");
    await user.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() =>
      expect(api.callsTo(`${S}create_case`)[0]?.data).toEqual({
        topic: "Enquiries",
        subject: "Provider not responding",
        message: "Paws & Claws hasn't replied for 2 days.",
      }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Request sent. Your case number is ISS-2026-00001. We usually reply within 2 working days, and we'll let you know here.",
    );
    expect(screen.queryByText(/by email/)).not.toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /ISS-2026-00001/ }).map((a) => a.getAttribute("href"))).toEqual([
      "/help/cases/ISS-2026-00001",
      "/help/cases/ISS-2026-00001",
    ]);
  });
});

describe("A support request", () => {
  const CASE = {
    name: "ISS-2026-00001",
    subject: "Provider not responding",
    issue_type: "Enquiries",
    status: "Open",
    description: "Paws &amp; Claws hasn&#x27;t replied.\nIt's been 2 days.",
    creation: "2026-12-15 10:02:00",
  };

  it("shows what you wrote, when, and its status", async () => {
    signedInParent({ "GET Issue/ISS-2026-00001": () => data(CASE) });
    renderWithProviders(<AppRoutes />, { route: "/help/cases/ISS-2026-00001" });
    expect(await screen.findByRole("heading", { name: "Provider not responding" })).toBeInTheDocument();
    expect(screen.getByText("ISS-2026-00001")).toBeInTheDocument();
    expect(screen.getByText("Open")).toBeInTheDocument();
    expect(screen.getByText(/^Enquiries · sent /)).toHaveTextContent(formatDateTime(CASE.creation));
    expect(screen.getByText(/Paws & Claws/).textContent).toBe("Paws & Claws hasn't replied.\nIt's been 2 days.");
    expect(screen.getByText("We usually reply within 2 working days, and we'll let you know here.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/help");
  });

  it("a closed request points to a new one", async () => {
    signedInParent({ "GET Issue/ISS-2026-00001": () => data({ ...CASE, status: "Resolved" }) });
    renderWithProviders(<AppRoutes />, { route: "/help/cases/ISS-2026-00001" });
    expect(await screen.findByText(/This request is resolved\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Send a new request" })).toHaveAttribute("href", "/help");
  });

  it("someone else's request shows the server's error", async () => {
    signedInParent({
      "GET Issue/ISS-2026-00009": () => frappeError(403, "No permission for Issue", "PermissionError"),
    });
    renderWithProviders(<AppRoutes />, { route: "/help/cases/ISS-2026-00009" });
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText("Provider not responding")).not.toBeInTheDocument();
  });

  it("a business account can open its own request", async () => {
    signedInProvider({ "GET Issue/ISS-2026-00001": () => data(CASE) });
    renderWithProviders(<AppRoutes />, { route: "/help/cases/ISS-2026-00001" });
    expect(await screen.findByRole("heading", { name: "Provider not responding" })).toBeInTheDocument();
  });
});
