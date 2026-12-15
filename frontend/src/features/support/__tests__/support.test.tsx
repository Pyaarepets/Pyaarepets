import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { renderWithProviders } from "@/test/render";
import { ok, signedInParent } from "@/test/frappe-mock";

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
    expect(screen.getByLabelText("Subject")).toHaveAccessibleDescription("Add a short subject");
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
    expect(await screen.findByText(/Case ISS-2026-00001 is open/)).toBeInTheDocument();
    expect(await screen.findByText("ISS-2026-00001 · Provider not responding")).toBeInTheDocument();
  });
});
