import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { hardNavigate } from "@/lib/navigation";
import { renderWithProviders } from "@/test/render";
import { frappeError, mockFrappe, ok, PROFILE, signedInParent } from "@/test/frappe-mock";

const GET = "pyaarepets.api.profile.get_my_profile";
const PROVIDERS = "pyaarepets.api.auth.get_social_login_providers";
const UPDATE = "pyaarepets.api.profile.update_my_profile";
const SET_PW = "pyaarepets.api.profile.set_password";

describe("Pet Parent profile page", () => {

  it("shows the header with the verified email, and only a password card (no ID, mobile or sign-in methods)", async () => {
    signedInParent({ [GET]: () => ok(PROFILE) });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    expect(await screen.findByRole("heading", { name: "Asha Patel" })).toBeInTheDocument();
    expect(screen.getByText("Pet Parent")).toBeInTheDocument();
    expect(screen.getByText("· Verified")).toBeInTheDocument(); // email
    expect(screen.queryByText(/PP-2026-00001/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Mobile/)).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Sign-in methods" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Set a password" })).toBeInTheDocument();
  });

  it("email is read-only", async () => {
    signedInParent({ [GET]: () => ok(PROFILE) });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    const email = await screen.findByLabelText("Email");
    expect(email).toHaveValue("asha@example.com");
    expect(email).toBeDisabled();
  });

  it("redirects to login when the session is missing", async () => {
    mockFrappe({ [PROVIDERS]: () => ok([]) });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    // client-side redirect to the login page
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(hardNavigate).not.toHaveBeenCalled();
  });

  it("shows other load errors", async () => {
    signedInParent({ [GET]: () => frappeError(404, "No Pet Parent profile found for this account.", "DoesNotExistError") });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    expect(await screen.findByText("No Pet Parent profile found for this account.")).toBeInTheDocument();
  });

  it("blocks invalid input on the client", async () => {
    const api = signedInParent({ [GET]: () => ok(PROFILE) });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    const pin = await screen.findByLabelText("Pincode");
    await userEvent.type(pin, "12ab345");
    expect(pin).toHaveValue("12345");
    await userEvent.clear(screen.getByLabelText("Full name"));
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByText("Enter a valid 6-digit pincode.")).toBeInTheDocument();
    expect(screen.getByText("Enter your full name (2–80 characters).")).toBeInTheDocument();
    expect(api.callsTo(UPDATE)).toHaveLength(0);
  });

  it("sends only changed fields, with language codes", async () => {
    const api = signedInParent({ [GET]: () => ok(PROFILE), [UPDATE]: (data) => ok({ ...PROFILE, ...data }) });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    await userEvent.type(await screen.findByLabelText("Pincode"), "395007");
    await userEvent.selectOptions(screen.getByLabelText("Preferred language"), "gu");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Profile saved.")).toBeInTheDocument();
    expect(api.callsTo(UPDATE)[0].data).toEqual({
      pincode: "395007",
      preferred_language: "gu",
    });
  });

  it("reports when nothing changed", async () => {
    const api = signedInParent({ [GET]: () => ok(PROFILE) });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    await userEvent.click(await screen.findByRole("button", { name: "Save changes" }));
    expect(screen.getByText("Nothing to update.")).toBeInTheDocument();
    expect(api.callsTo(UPDATE)).toHaveLength(0);
  });

  it("shows server errors on save", async () => {
    signedInParent({ [GET]: () => ok(PROFILE), [UPDATE]: () => frappeError(417, "City is too long.") });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    await userEvent.type(await screen.findByLabelText("Pincode"), "395007");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("City is too long.")).toBeInTheDocument();
  });

  it("sets a first password on the Frappe user", async () => {
    const api = signedInParent({ [GET]: () => ok(PROFILE), [SET_PW]: () => ok({ ok: true }) });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    await screen.findByRole("heading", { name: "Set a password" });
    expect(screen.queryByLabelText("Current password")).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("New password"), "short");
    await userEvent.click(screen.getByRole("button", { name: "Set password" }));
    expect(screen.getByText("Use at least 8 characters.")).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText("New password"));
    await userEvent.type(screen.getByLabelText("New password"), "long-enough-1");
    await userEvent.type(screen.getByLabelText("Confirm new password"), "different-1");
    await userEvent.click(screen.getByRole("button", { name: "Set password" }));
    expect(screen.getByText("Passwords don't match.")).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText("Confirm new password"));
    await userEvent.type(screen.getByLabelText("Confirm new password"), "long-enough-1");
    await userEvent.click(screen.getByRole("button", { name: "Set password" }));
    expect(await screen.findByText("Password set.")).toBeInTheDocument();
    expect(api.callsTo(SET_PW)[0].data).toEqual({ new_password: "long-enough-1" });
  });

  it("changing a password requires the current one and maps 401", async () => {
    const hasPw = { ...PROFILE, has_password: true };
    const api = signedInParent({ [GET]: () => ok(hasPw), [SET_PW]: () => frappeError(401, "Incorrect password", "AuthenticationError") });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    await userEvent.type(await screen.findByLabelText("Current password"), "old-password");
    await userEvent.type(screen.getByLabelText("New password"), "new-password-1");
    await userEvent.type(screen.getByLabelText("Confirm new password"), "new-password-1");
    await userEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("Current password is incorrect.")).toBeInTheDocument();
    expect(api.callsTo(SET_PW)[0].data).toEqual({ new_password: "new-password-1", current_password: "old-password" });
  });

  it("saves a changed state", async () => {
    const user = userEvent.setup();
    const api = signedInParent({ [GET]: () => ok(PROFILE), [UPDATE]: () => ok({ ...PROFILE, state: "Maharashtra" }) });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    const state = await screen.findByLabelText("State");
    expect(state).toHaveValue("Gujarat");
    await user.selectOptions(state, "Maharashtra");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(api.callsTo(UPDATE)[0]?.data).toEqual({ state: "Maharashtra" }));
  });
});
