import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { hardNavigate } from "@/lib/navigation";
import { renderWithProviders } from "@/test/render";
import { frappeError, mockFrappe, ok, PROFILE } from "@/test/frappe-mock";

const GET = "pyaarepets.api.profile.get_my_profile";
const PROVIDERS = "pyaarepets.api.auth.get_social_login_providers";
const UPDATE = "pyaarepets.api.profile.update_my_profile";
const SET_PW = "pyaarepets.api.profile.set_password";

describe("Pet Parent profile page", () => {

  it("shows header, verification status and sign-in methods", async () => {
    mockFrappe({ [GET]: () => ok(PROFILE) });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    expect(await screen.findByRole("heading", { name: "Asha Patel" })).toBeInTheDocument();
    expect(screen.getByText("Pet Parent")).toBeInTheDocument();
    expect(screen.getByText("ID PP-2026-00001")).toBeInTheDocument();
    expect(screen.getByText("· Verified")).toBeInTheDocument(); // email
    expect(screen.getByText("· Not verified (coming soon)")).toBeInTheDocument(); // mobile
    const methods = screen.getByRole("heading", { name: "Sign-in methods" }).closest("div")!;
    expect(within(methods).getByText("Mobile OTP").closest("li")).toHaveTextContent("Coming soon");
    expect(within(methods).getByText("Email & password").closest("li")).toHaveTextContent("Off");
    expect(screen.getByRole("heading", { name: "Set a password" })).toBeInTheDocument();
  });

  it("email is read-only", async () => {
    mockFrappe({ [GET]: () => ok(PROFILE) });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    const email = await screen.findByLabelText("Email");
    expect(email).toHaveValue("asha@example.com");
    expect(email).toBeDisabled();
  });

  it("redirects to login when the session is missing", async () => {
    mockFrappe({ [GET]: () => frappeError(403, "Please log in to continue.", "PermissionError"), [PROVIDERS]: () => ok([]) });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    // client-side redirect to the login page
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(hardNavigate).not.toHaveBeenCalled();
  });

  it("shows other load errors", async () => {
    mockFrappe({ [GET]: () => frappeError(404, "No Pet Parent profile found for this account.", "DoesNotExistError") });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    expect(await screen.findByText("No Pet Parent profile found for this account.")).toBeInTheDocument();
  });

  it("blocks invalid input on the client", async () => {
    const api = mockFrappe({ [GET]: () => ok(PROFILE) });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    const pin = await screen.findByLabelText("Pincode");
    await userEvent.type(pin, "12ab345");
    expect(pin).toHaveValue("12345");
    await userEvent.clear(screen.getByLabelText("Full name"));
    await userEvent.clear(screen.getByLabelText("Mobile number"));
    await userEvent.type(screen.getByLabelText("Mobile number"), "123");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByText("Enter a valid 6-digit pincode.")).toBeInTheDocument();
    expect(screen.getByText("Enter your full name (2–80 characters).")).toBeInTheDocument();
    expect(screen.getByText("Enter a valid 10-digit Indian mobile number.")).toBeInTheDocument();
    expect(api.callsTo(UPDATE)).toHaveLength(0);
  });

  it("sends only changed fields, with language codes and normalised mobile", async () => {
    const api = mockFrappe({ [GET]: () => ok(PROFILE), [UPDATE]: (data) => ok({ ...PROFILE, ...data }) });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    await userEvent.type(await screen.findByLabelText("Pincode"), "395007");
    await userEvent.selectOptions(screen.getByLabelText("Preferred language"), "gu");
    const mobile = screen.getByLabelText("Mobile number");
    await userEvent.clear(mobile);
    await userEvent.type(mobile, "91234 56789");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Profile saved.")).toBeInTheDocument();
    expect(api.callsTo(UPDATE)[0].data).toEqual({
      pincode: "395007",
      preferred_language: "gu",
      mobile_no: "+919123456789",
    });
  });

  it("reports when nothing changed", async () => {
    const api = mockFrappe({ [GET]: () => ok(PROFILE) });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    await userEvent.click(await screen.findByRole("button", { name: "Save changes" }));
    expect(screen.getByText("Nothing to update.")).toBeInTheDocument();
    expect(api.callsTo(UPDATE)).toHaveLength(0);
  });

  it("shows server errors on save", async () => {
    mockFrappe({ [GET]: () => ok(PROFILE), [UPDATE]: () => frappeError(417, "This mobile number is already used by another account.") });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    const mobile = await screen.findByLabelText("Mobile number");
    await userEvent.clear(mobile);
    await userEvent.type(mobile, "9000000000");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("This mobile number is already used by another account.")).toBeInTheDocument();
  });

  it("sets a first password on the Frappe user", async () => {
    const api = mockFrappe({ [GET]: () => ok(PROFILE), [SET_PW]: () => ok({ ok: true }) });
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
    const hasPw = { ...PROFILE, has_password: true, login_methods: { ...PROFILE.login_methods, email_password: true } };
    const api = mockFrappe({ [GET]: () => ok(hasPw), [SET_PW]: () => frappeError(401, "Incorrect password", "AuthenticationError") });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    await userEvent.type(await screen.findByLabelText("Current password"), "old-password");
    await userEvent.type(screen.getByLabelText("New password"), "new-password-1");
    await userEvent.type(screen.getByLabelText("Confirm new password"), "new-password-1");
    await userEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("Current password is incorrect.")).toBeInTheDocument();
    expect(api.callsTo(SET_PW)[0].data).toEqual({ new_password: "new-password-1", current_password: "old-password" });
  });

  it("logs out through Frappe and returns to login", async () => {
    const api = mockFrappe({ [GET]: () => ok(PROFILE), logout: () => ok(null) });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    await userEvent.click(await screen.findByRole("button", { name: "Log out" }));
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/sign-in"));
    expect(api.callsTo("logout")[0].httpMethod).toBe("POST");
  });

  it("saves a changed state", async () => {
    const user = userEvent.setup();
    const api = mockFrappe({ [GET]: () => ok(PROFILE), [UPDATE]: () => ok({ ...PROFILE, state: "Maharashtra" }) });
    renderWithProviders(<AppRoutes />, { route: "/my-profile" });
    const state = await screen.findByLabelText("State");
    expect(state).toHaveValue("Gujarat");
    await user.selectOptions(state, "Maharashtra");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(api.callsTo(UPDATE)[0]?.data).toEqual({ state: "Maharashtra" }));
  });
});
