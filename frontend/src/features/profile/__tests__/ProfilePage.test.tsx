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

describe("Pet Parent profile page", () => {

  it("shows the header with the verified email, with no password card, ID or sign-in methods (reset is Forgot password)", async () => {
    signedInParent({ [GET]: () => ok(PROFILE) });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    expect(await screen.findByRole("heading", { name: "Asha Patel" })).toBeInTheDocument();
    expect(screen.getByText("Pet Parent")).toBeInTheDocument();
    expect(screen.getByText("· Verified")).toBeInTheDocument(); // email
    expect(screen.queryByText(/PP-2026-00001/)).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Sign-in methods" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /password/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/New password/)).not.toBeInTheDocument();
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

  it("loads the account in the first request, without waiting for Frappe's session check", async () => {
    const api = signedInParent({ [GET]: () => ok(PROFILE) });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    expect(await screen.findByLabelText("Email")).toHaveValue("asha@example.com");
    expect(api.callsTo("pyaarepets.api.profile.get_account")).toHaveLength(1);
    expect(api.callsTo("frappe.auth.get_logged_user")).toHaveLength(0);
  });

  it("an expired session (cookie still set, server refuses) goes to the login page", async () => {
    signedInParent({
      [PROVIDERS]: () => ok([]),
      "pyaarepets.api.profile.get_account": () => frappeError(403, "Please log in to continue.", "PermissionError"),
      "frappe.auth.get_logged_user": () => frappeError(401, "Not permitted", "AuthenticationError"),
    });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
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

  it("adds, shows and checks the mobile number; the address has line 1, city, state and pincode", async () => {
    const api = signedInParent({
      [GET]: () => ok({ ...PROFILE, mobile_no: "+919876543210" }),
      [UPDATE]: (data) => ok({ ...PROFILE, ...data }),
    });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    const mobile = await screen.findByLabelText("Mobile number");
    expect(mobile).toHaveValue("9876543210");
    for (const label of ["Address line 1", "City", "State", "Pincode"]) expect(screen.getByLabelText(label)).toBeInTheDocument();
    await userEvent.clear(mobile);
    await userEvent.type(mobile, "123");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByText("Enter a valid 10-digit Indian mobile number.")).toBeInTheDocument();
    expect(api.callsTo(UPDATE)).toHaveLength(0);
    await userEvent.clear(mobile);
    await userEvent.type(mobile, "91234 56789");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Profile saved.")).toBeInTheDocument();
    expect(api.callsTo(UPDATE)[0].data).toEqual({ mobile_no: "+919123456789" });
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
