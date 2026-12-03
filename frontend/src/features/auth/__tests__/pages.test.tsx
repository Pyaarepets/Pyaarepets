import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { loadSignupTicket, saveSignupTicket } from "@/features/auth/signup-ticket";
import { AppRoutes } from "@/App";
import { hardNavigate } from "@/lib/navigation";
import { renderWithProviders } from "@/test/render";
import { frappeError, mockFrappe, ok } from "@/test/frappe-mock";

const SEND = "pyaarepets.api.auth.send_otp";
const VERIFY = "pyaarepets.api.auth.verify_otp";
const SIGNUP = "pyaarepets.api.auth.complete_signup";
const PROVIDERS = "pyaarepets.api.auth.get_social_login_providers";
const sent = (purpose: string) =>
  ok({ sent: true, email: "asha@example.com", purpose, expires_in: 300, resend_after: 300 });
const TOKEN = "t".repeat(43);
const renderLogin = (route = "/sign-in?next=%2Fmy-profile%3Ftab%3D1") => renderWithProviders(<AppRoutes />, { route });

async function enterEmailOtp(submit: string) {
  await userEvent.type(screen.getByLabelText("Email"), "asha@example.com");
  await userEvent.click(screen.getByRole("button", { name: "Continue" }));
  await userEvent.type(await screen.findByLabelText("Code"), "123456");
  await userEvent.click(screen.getByRole("button", { name: submit }));
}

describe("Login page", () => {

  it("offers email code and password for every account, with no mobile or coming-soon options", () => {
    mockFrappe({ [PROVIDERS]: () => ok([]) });
    renderLogin();
    expect(screen.getByRole("tab", { name: "Email code" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Password" })).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.queryByText(/coming soon/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /Mobile/ })).not.toBeInTheDocument();
  });

  it("password login links to forgot password", async () => {
    mockFrappe({ [PROVIDERS]: () => ok([]) });
    renderLogin();
    await userEvent.click(screen.getByRole("tab", { name: "Password" }));
    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute("href", "/forgot-password");
  });

  it("logs a Pet Parent in with email OTP and goes to `next`", async () => {
    const api = mockFrappe({
      [PROVIDERS]: () => ok([]),
      [SEND]: () => sent("login"),
      [VERIFY]: () => ok({ status: "logged_in", user: "asha@example.com" }),
    });
    renderLogin();
    await enterEmailOtp("Continue");
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/my-profile?tab=1"));
    expect(api.callsTo(SEND)[0].data).toEqual({ email: "asha@example.com", purpose: "login" });
  });

  it("ignores an unsafe `next` parameter", async () => {
    mockFrappe({
      [PROVIDERS]: () => ok([]),
      [SEND]: () => sent("login"),
      [VERIFY]: () => ok({ status: "logged_in", user: "u" }),
    });
    renderLogin("/sign-in?next=https%3A%2F%2Fevil.example");
    await enterEmailOtp("Continue");
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/home"));
  });

  it("unknown email shows the error with a sign-up link", async () => {
    mockFrappe({
      [PROVIDERS]: () => ok([]),
      [SEND]: () => frappeError(404, "No Pet Parent account found for this email. Please sign up first.", "DoesNotExistError"),
    });
    renderLogin();
    await userEvent.type(screen.getByLabelText("Email"), "new@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText(/No Pet Parent account found/)).toBeInTheDocument();
    for (const link of screen.getAllByRole("link", { name: "Create an account" })) expect(link).toHaveAttribute("href", "/signup");
  });

  it("password tab uses Frappe's built-in login", async () => {
    const api = mockFrappe({
      [PROVIDERS]: () => ok([]),
      login: () => ({ status: 200, body: { message: "No App", home_page: "/me" } }),
    });
    renderLogin();
    await userEvent.click(screen.getByRole("tab", { name: "Password" }));
    await userEvent.type(screen.getByLabelText("Email"), "a@b.co");
    await userEvent.type(screen.getByLabelText("Password"), "pw-123456");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/my-profile?tab=1"));
    expect(api.callsTo("login")[0].data).toMatchObject({ usr: "a@b.co", pwd: "pw-123456" });
  });

  it("staff password login goes to Desk (/app), or to Frappe's redirect-to", async () => {
    const staff = { status: 200, body: { message: "Logged In", home_page: "/app" } };
    mockFrappe({ [PROVIDERS]: () => ok([]), login: () => staff });
    renderLogin("/sign-in");
    await userEvent.click(screen.getByRole("tab", { name: "Password" }));
    await userEvent.type(screen.getByLabelText("Email"), "staff@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "pw-123456");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/app"));
  });

  it("honours Frappe's own redirect-to parameter", async () => {
    mockFrappe({
      [PROVIDERS]: () => ok([]),
      login: () => ({ status: 200, body: { message: "Logged In", home_page: "/app" } }),
    });
    renderLogin("/sign-in?redirect-to=%2Fapp%2Fpet-parent");
    await userEvent.click(screen.getByRole("tab", { name: "Password" }));
    await userEvent.type(screen.getByLabelText("Email"), "staff@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "pw-123456");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/app/pet-parent"));
  });

  it("shows Google when Frappe has it configured", async () => {
    mockFrappe({ [PROVIDERS]: () => ok([{ name: "google", label: "Google", auth_url: "https://accounts.google.com/x" }]) });
    renderLogin();
    expect(await screen.findByRole("link", { name: "Continue with Google" })).toBeInTheDocument();
  });
});

describe("Signup page", () => {

  it("starts with email verification", async () => {
    mockFrappe({});
    renderWithProviders(<AppRoutes />, { route: "/signup" });
    expect(await screen.findByRole("heading", { name: "Create your account" })).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByText("For pet parents and pet-care businesses.")).toBeInTheDocument();
  });

  it("existing email shows the server error with a login link", async () => {
    mockFrappe({ [SEND]: () => frappeError(417, "An account with this email already exists. Please log in instead.") });
    renderWithProviders(<AppRoutes />, { route: "/signup" });
    await userEvent.type(await screen.findByLabelText("Email"), "asha@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText(/already exists/)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Log in" })[0]).toHaveAttribute("href", "/sign-in");
  });

  it("verifies the email (purpose=signup) then shows the details form", async () => {
    const api = mockFrappe({
      [SEND]: () => sent("signup"),
      [VERIFY]: () => ok({ status: "signup_required", signup_token: TOKEN, expires_in: 600, email: "asha@example.com" }),
    });
    renderWithProviders(<AppRoutes />, { route: "/signup" });
    await screen.findByLabelText("Email");
    await enterEmailOtp("Continue");
    expect(await screen.findByRole("heading", { name: "Create your account" })).toBeInTheDocument();
    expect(screen.getByText(/asha@example.com verified/)).toBeInTheDocument();
    expect(api.callsTo(SEND)[0].data).toEqual({ email: "asha@example.com", purpose: "signup" });
    expect(loadSignupTicket()).toMatchObject({ token: TOKEN, email: "asha@example.com" });
  });

  it("validates name, mobile and terms, clearing errors on edit", async () => {
    saveSignupTicket(TOKEN, "asha@example.com", 600);
    const api = mockFrappe({});
    renderWithProviders(<AppRoutes />, { route: "/signup" });
    await userEvent.click(await screen.findByRole("button", { name: "Create account" }));
    expect(screen.getByText("Enter your full name (2–80 characters).")).toBeInTheDocument();
    expect(screen.getByText("Enter a valid 10-digit Indian mobile number.")).toBeInTheDocument();
    expect(screen.getByText("Please accept to continue.")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Full name"), "Asha");
    expect(screen.queryByText("Enter your full name (2–80 characters).")).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Mobile number"), "9");
    expect(screen.queryByText("Enter a valid 10-digit Indian mobile number.")).not.toBeInTheDocument();
    expect(screen.getByText("Used to reach you about enquiries.")).toBeInTheDocument();
    expect(api.calls).toHaveLength(0);
  });

  it("creates the account with the right payload and redirects", async () => {
    saveSignupTicket(TOKEN, "asha@example.com", 600);
    const api = mockFrappe({ [SIGNUP]: () => ok({ status: "logged_in", user: "asha@example.com" }) });
    renderWithProviders(<AppRoutes />, { route: "/signup" });
    await userEvent.type(await screen.findByLabelText("Full name"), "  Asha   Patel ");
    await userEvent.type(screen.getByLabelText("Mobile number"), "98765 43210");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/home"));
    expect(api.callsTo(SIGNUP)[0].data).toEqual({
      signup_token: TOKEN,
      full_name: "Asha Patel",
      mobile_no: "+919876543210",
      account_type: "Pet Parent",
    });
    expect(loadSignupTicket()).toBeNull();
  });

  it("a pet-care business signs up as a Service Provider and goes to /business", async () => {
    saveSignupTicket(TOKEN, "kunal@example.com", 600);
    const api = mockFrappe({ [SIGNUP]: () => ok({ status: "logged_in", user: "kunal@example.com" }) });
    renderWithProviders(<AppRoutes />, { route: "/signup" });
    await userEvent.click(await screen.findByRole("radio", { name: "Pet-care business" }));
    await userEvent.type(screen.getByLabelText("Full name"), "Kunal Desai");
    await userEvent.type(screen.getByLabelText("Mobile number"), "98250 00001");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/business"));
    expect(api.callsTo(SIGNUP)[0].data).toMatchObject({ account_type: "Service Provider" });
  });

  it("shows server validation errors (e.g. mobile already used)", async () => {
    saveSignupTicket(TOKEN, "asha@example.com", 600);
    mockFrappe({ [SIGNUP]: () => frappeError(417, "This mobile number is already used by another account.") });
    renderWithProviders(<AppRoutes />, { route: "/signup" });
    await userEvent.type(await screen.findByLabelText("Full name"), "Asha");
    await userEvent.type(screen.getByLabelText("Mobile number"), "9876543210");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("This mobile number is already used by another account.")).toBeInTheDocument();
  });

  it("returns to email verification when the ticket expired on the server", async () => {
    saveSignupTicket(TOKEN, "asha@example.com", 600);
    mockFrappe({ [SIGNUP]: () => frappeError(401, "Your verification has expired.", "AuthenticationError") });
    renderWithProviders(<AppRoutes />, { route: "/signup" });
    await userEvent.type(await screen.findByLabelText("Full name"), "Asha");
    await userEvent.type(screen.getByLabelText("Mobile number"), "9876543210");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByLabelText("Email")).toBeInTheDocument();
    expect(loadSignupTicket()).toBeNull();
  });
});
