import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { hardNavigate } from "@/lib/navigation";
import { renderWithProviders } from "@/test/render";
import { mockFrappe, ok } from "@/test/frappe-mock";

const SEND = "pyaarepets.api.auth.send_otp";
const VERIFY = "pyaarepets.api.auth.verify_otp";
const UPDATE = "frappe.core.doctype.user.user.update_password";

describe("Forgot password", () => {
  it("sends a code, verifies it, saves the new password and logs in", async () => {
    const api = mockFrappe({
      [SEND]: () => ok({ sent: true, email: "asha@example.com", purpose: "reset", expires_in: 300, resend_after: 60 }),
      [VERIFY]: () => ok({ status: "reset_allowed", reset_key: "k1" }),
      [UPDATE]: () => ok("/home"),
    });
    renderWithProviders(<AppRoutes />, { route: "/forgot-password" });
    expect(await screen.findByRole("heading", { name: "Forgot your password?" })).toBeInTheDocument();
    expect(screen.getByText("Enter the email you signed up with. We'll send you a 6-digit code.")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Email"), " Asha@Example.com ");
    await userEvent.click(screen.getByRole("button", { name: "Send code" }));
    expect(await screen.findByRole("heading", { name: "Check your email" })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Code"), "123456");
    await userEvent.click(screen.getByRole("button", { name: "Verify" }));

    await userEvent.type(await screen.findByLabelText("New password"), "New-pass-2026");
    await userEvent.type(screen.getByLabelText("Confirm password"), "Other-pass-2026");
    await userEvent.click(screen.getByRole("button", { name: "Save password" }));
    expect(screen.getByLabelText("Confirm password")).toHaveAccessibleDescription("The passwords don't match.");
    await userEvent.clear(screen.getByLabelText("Confirm password"));
    await userEvent.type(screen.getByLabelText("Confirm password"), "New-pass-2026");
    await userEvent.click(screen.getByRole("button", { name: "Save password" }));

    expect(await screen.findByText("Password changed. You're now logged in.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(hardNavigate).toHaveBeenCalledWith("/home");
    expect(api.callsTo(SEND)[0].data).toEqual({ email: "asha@example.com", purpose: "reset" });
    expect(api.callsTo(UPDATE)[0].data).toEqual({ key: "k1", new_password: "New-pass-2026", logout_all_sessions: 1 });
  });
});

describe("Update password", () => {
  it("sets the new password with the emailed key and signs in", async () => {
    const api = mockFrappe({ [UPDATE]: () => ok("/home") });
    renderWithProviders(<AppRoutes />, { route: "/update-password?key=abc123" });
    await userEvent.type(await screen.findByLabelText("New password"), "short");
    await userEvent.click(screen.getByRole("button", { name: "Save password" }));
    expect(screen.getByLabelText("New password")).toHaveAccessibleDescription("Use at least 8 characters.");
    await userEvent.clear(screen.getByLabelText("New password"));
    await userEvent.type(screen.getByLabelText("New password"), "New-pass-2026");
    await userEvent.type(screen.getByLabelText("Confirm password"), "New-pass-2026");
    await userEvent.click(screen.getByRole("button", { name: "Save password" }));
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/home"));
    expect(api.callsTo(UPDATE)[0].data).toEqual({ key: "abc123", new_password: "New-pass-2026", logout_all_sessions: 1 });
  });

  it("shows Frappe's message for an expired link", async () => {
    mockFrappe({ [UPDATE]: () => ({ status: 410, body: { message: "The reset password link has been expired" } }) });
    renderWithProviders(<AppRoutes />, { route: "/update-password?key=old" });
    await userEvent.type(await screen.findByLabelText("New password"), "New-pass-2026");
    await userEvent.type(screen.getByLabelText("Confirm password"), "New-pass-2026");
    await userEvent.click(screen.getByRole("button", { name: "Save password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("expired");
  });

  it("explains an incomplete link", async () => {
    mockFrappe({});
    renderWithProviders(<AppRoutes />, { route: "/update-password" });
    expect(await screen.findByText("This reset link is incomplete. Request a new code instead.")).toBeInTheDocument();
  });
});
