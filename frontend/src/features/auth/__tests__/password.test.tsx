import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { hardNavigate } from "@/lib/navigation";
import { renderWithProviders } from "@/test/render";
import { mockFrappe, ok } from "@/test/frappe-mock";

const RESET = "frappe.core.doctype.user.user.reset_password";
const UPDATE = "frappe.core.doctype.user.user.update_password";

describe("Forgot password", () => {
  it("validates the email, then asks Frappe to send the link and shows a neutral message", async () => {
    const api = mockFrappe({ [RESET]: () => ok(null) });
    renderWithProviders(<AppRoutes />, { route: "/forgot-password" });
    await userEvent.click(await screen.findByRole("button", { name: "Send reset link" }));
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Enter a valid email address.");
    await userEvent.type(screen.getByLabelText("Email"), " Asha@Example.com ");
    await userEvent.click(screen.getByRole("button", { name: "Send reset link" }));
    expect(await screen.findByText(/If an account exists for/)).toBeInTheDocument();
    expect(api.callsTo(RESET)[0].data).toEqual({ user: "asha@example.com" });
  });
});

describe("Update password", () => {
  it("sets the new password with the emailed key and signs in", async () => {
    const api = mockFrappe({ [UPDATE]: () => ok("/home") });
    renderWithProviders(<AppRoutes />, { route: "/update-password?key=abc123" });
    await userEvent.type(await screen.findByLabelText("New password"), "short");
    await userEvent.click(screen.getByRole("button", { name: "Update password" }));
    expect(screen.getByLabelText("New password")).toHaveAccessibleDescription("Use at least 8 characters.");
    await userEvent.clear(screen.getByLabelText("New password"));
    await userEvent.type(screen.getByLabelText("New password"), "New-pass-2026");
    await userEvent.type(screen.getByLabelText("Confirm new password"), "New-pass-2026");
    await userEvent.click(screen.getByRole("button", { name: "Update password" }));
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/home"));
    expect(api.callsTo(UPDATE)[0].data).toEqual({ key: "abc123", new_password: "New-pass-2026", logout_all_sessions: 1 });
  });

  it("shows Frappe's message for an expired link", async () => {
    mockFrappe({ [UPDATE]: () => ({ status: 410, body: { message: "The reset password link has been expired" } }) });
    renderWithProviders(<AppRoutes />, { route: "/update-password?key=old" });
    await userEvent.type(await screen.findByLabelText("New password"), "New-pass-2026");
    await userEvent.type(screen.getByLabelText("Confirm new password"), "New-pass-2026");
    await userEvent.click(screen.getByRole("button", { name: "Update password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("expired");
  });

  it("explains an incomplete link", async () => {
    mockFrappe({});
    renderWithProviders(<AppRoutes />, { route: "/update-password" });
    expect(await screen.findByText("This reset link is incomplete. Request a new one.")).toBeInTheDocument();
  });
});
