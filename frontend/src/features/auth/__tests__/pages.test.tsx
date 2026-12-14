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

async function enterEmailOtp() {
  await userEvent.type(screen.getByLabelText("Email"), "asha@example.com");
  await userEvent.click(screen.getByRole("button", { name: "Continue" }));
  await userEvent.type(await screen.findByLabelText("Code"), "123456");
  await userEvent.click(screen.getByRole("button", { name: "Verify" }));
}

async function passwordLogin(email: string) {
  await userEvent.type(screen.getByLabelText("Email"), email);
  await userEvent.type(screen.getByLabelText("Password"), "pw-123456");
  await userEvent.click(screen.getByRole("button", { name: "Log in" }));
}

async function fillDetails(name = "Asha") {
  await userEvent.type(await screen.findByLabelText("Full name"), name);
  await userEvent.type(screen.getByLabelText("Password"), "Secret-2026");
  await userEvent.click(screen.getByRole("checkbox"));
  await userEvent.click(screen.getByRole("button", { name: "Create account" }));
}

describe("Login page", () => {

  it("offers Google and email + password only, with links to forgot password and sign up", async () => {
    mockFrappe({ [PROVIDERS]: () => ok([{ name: "google", label: "Google", auth_url: "https://accounts.google.com/x" }]) });
    renderLogin();
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Continue with Google" })).toBeInTheDocument();
    expect(screen.getByText("or")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(screen.queryByText(/code/i)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute("href", "/forgot-password");
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/signup");
  });

  it("logs in with Frappe's built-in login and goes to `next`", async () => {
    const api = mockFrappe({
      [PROVIDERS]: () => ok([]),
      login: () => ({ status: 200, body: { message: "No App", home_page: "/me" } }),
    });
    renderLogin();
    await passwordLogin("a@b.co");
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/my-profile?tab=1"));
    expect(api.callsTo("login")[0].data).toMatchObject({ usr: "a@b.co", pwd: "pw-123456" });
  });

  it("ignores an unsafe `next` parameter", async () => {
    mockFrappe({ [PROVIDERS]: () => ok([]), login: () => ({ status: 200, body: { message: "No App" } }) });
    renderLogin("/sign-in?next=https%3A%2F%2Fevil.example");
    await passwordLogin("a@b.co");
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/home"));
  });

  it.each([
    ["cancelled", "Google sign-in was cancelled. Please try again."],
    ["expired", "That Google sign-in has expired. Please try again."],
    ["disabled", "This account is disabled. Please contact support."],
    ["signup_off", "Sign-up with Google is turned off right now. Please sign up with your email."],
    ["failed", "Google sign-in didn't work. Please try again."],
    ["something-else", "Google sign-in didn't work. Please try again."],
  ])("explains why Google sign-in came back: %s", async (reason, message) => {
    mockFrappe({ [PROVIDERS]: () => ok([]) });
    renderLogin(`/sign-in?google=${reason}`);
    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it("shows no Google message on a plain visit", async () => {
    mockFrappe({ [PROVIDERS]: () => ok([]) });
    renderLogin("/sign-in");
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(screen.queryByText(/Google sign-in/)).not.toBeInTheDocument();
  });

  it("shows a clear message for a wrong password", async () => {
    mockFrappe({
      [PROVIDERS]: () => ok([]),
      login: () => frappeError(401, "Invalid login credentials", "AuthenticationError"),
      "pyaarepets.api.auth.account_exists": () => ok({ exists: true }),
    });
    renderLogin();
    await passwordLogin("a@b.co");
    expect(await screen.findByText("Incorrect email or password.")).toBeInTheDocument();
  });

  it("staff password login goes to Desk (/app)", async () => {
    mockFrappe({ [PROVIDERS]: () => ok([]), login: () => ({ status: 200, body: { message: "Logged In", home_page: "/app" } }) });
    renderLogin("/sign-in");
    await passwordLogin("staff@example.com");
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/app"));
  });

  it("honours Frappe's own redirect-to parameter", async () => {
    mockFrappe({ [PROVIDERS]: () => ok([]), login: () => ({ status: 200, body: { message: "Logged In", home_page: "/app" } }) });
    renderLogin("/sign-in?redirect-to=%2Fapp%2Fpet-parent");
    await passwordLogin("staff@example.com");
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/app/pet-parent"));
  });

  it("shows Google when Frappe has it configured", async () => {
    mockFrappe({ [PROVIDERS]: () => ok([{ name: "google", label: "Google", auth_url: "https://accounts.google.com/x" }]) });
    renderLogin();
    expect(await screen.findByRole("link", { name: "Continue with Google" })).toBeInTheDocument();
  });
});

describe("Signup page", () => {

  it("starts with Google or email verification", async () => {
    mockFrappe({ [PROVIDERS]: () => ok([{ name: "google", label: "Google", auth_url: "https://accounts.google.com/x" }]) });
    renderWithProviders(<AppRoutes />, { route: "/signup" });
    expect(await screen.findByRole("heading", { name: "Create your account" })).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByText("For pet parents and pet-care businesses.")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Continue with Google" })).toBeInTheDocument();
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
    await enterEmailOtp();
    expect(await screen.findByRole("heading", { name: "Almost done" })).toBeInTheDocument();
    expect(screen.getByText(/asha@example.com verified/)).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Contact and address (optional)" })).toBeInTheDocument();
    expect(api.callsTo(SEND)[0].data).toEqual({ email: "asha@example.com", purpose: "signup" });
    expect(loadSignupTicket()).toMatchObject({ token: TOKEN, email: "asha@example.com" });
  });

  it("validates name, password and terms, clearing errors on edit", async () => {
    saveSignupTicket(TOKEN, "asha@example.com", 600);
    const api = mockFrappe({});
    renderWithProviders(<AppRoutes />, { route: "/signup" });
    await userEvent.click(await screen.findByRole("button", { name: "Create account" }));
    expect(screen.getByText("Enter your full name (2–80 characters).")).toBeInTheDocument();
    expect(screen.getByText("Use at least 8 characters.")).toBeInTheDocument();
    expect(screen.getByText("Please accept to continue.")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Full name"), "Asha");
    expect(screen.queryByText("Enter your full name (2–80 characters).")).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Password"), "x");
    expect(screen.queryByText("Use at least 8 characters.")).not.toBeInTheDocument();
    expect(api.calls).toHaveLength(0);
  });

  it("creates the account with the right payload and redirects", async () => {
    saveSignupTicket(TOKEN, "asha@example.com", 600);
    const api = mockFrappe({ [SIGNUP]: () => ok({ status: "logged_in", user: "asha@example.com" }) });
    renderWithProviders(<AppRoutes />, { route: "/signup" });
    await fillDetails("  Asha   Patel ");
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/home"));
    expect(api.callsTo(SIGNUP)[0].data).toEqual({
      signup_token: TOKEN,
      full_name: "Asha Patel",
      password: "Secret-2026",
      account_type: "Pet Parent",
      state: "Gujarat",
    });
    expect(loadSignupTicket()).toBeNull();
  });

  it("a Pet Parent can add a mobile and address, sent with the sign-up", async () => {
    saveSignupTicket(TOKEN, "asha@example.com", 600);
    const api = mockFrappe({ [SIGNUP]: () => ok({ status: "logged_in", user: "asha@example.com" }) });
    renderWithProviders(<AppRoutes />, { route: "/signup" });
    await userEvent.type(await screen.findByLabelText("Mobile number"), "98765 43210");
    await userEvent.type(screen.getByLabelText("Address line 1"), " 12 MG Road ");
    await userEvent.type(screen.getByLabelText("City"), "Surat");
    await userEvent.selectOptions(screen.getByLabelText("State"), "Maharashtra");
    await userEvent.type(screen.getByLabelText("Pincode"), "395007");
    await fillDetails("Asha Patel");
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/home"));
    expect(api.callsTo(SIGNUP)[0].data).toMatchObject({
      mobile_no: "+919876543210",
      address: "12 MG Road",
      city: "Surat",
      state: "Maharashtra",
      pincode: "395007",
    });
  });

  it("checks a mobile and pincode only when filled in", async () => {
    saveSignupTicket(TOKEN, "asha@example.com", 600);
    const api = mockFrappe({});
    renderWithProviders(<AppRoutes />, { route: "/signup" });
    await userEvent.type(await screen.findByLabelText("Mobile number"), "12345");
    await userEvent.type(screen.getByLabelText("Pincode"), "39");
    await fillDetails("Asha Patel");
    expect(screen.getByText("Enter a valid 10-digit Indian mobile number.")).toBeInTheDocument();
    expect(screen.getByText("Enter a valid 6-digit pincode.")).toBeInTheDocument();
    expect(api.calls).toHaveLength(0);
    await userEvent.type(screen.getByLabelText("Mobile number"), "0");
    expect(screen.queryByText("Enter a valid 10-digit Indian mobile number.")).not.toBeInTheDocument();
  });

  it("a pet-care business signs up as a Service Provider and goes to /business", async () => {
    saveSignupTicket(TOKEN, "kunal@example.com", 600);
    const api = mockFrappe({ [SIGNUP]: () => ok({ status: "logged_in", user: "kunal@example.com" }) });
    renderWithProviders(<AppRoutes />, { route: "/signup" });
    await userEvent.click(await screen.findByRole("radio", { name: "Pet-care business" }));
    await fillDetails("Kunal Desai");
    expect(screen.queryByLabelText("Mobile number")).not.toBeInTheDocument(); // businesses add it in their application
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/business"));
    expect(api.callsTo(SIGNUP)[0].data).toMatchObject({ account_type: "Service Provider" });
    expect(api.callsTo(SIGNUP)[0].data).not.toHaveProperty("state");
  });

  it("shows server validation errors (e.g. weak password)", async () => {
    saveSignupTicket(TOKEN, "asha@example.com", 600);
    mockFrappe({ [SIGNUP]: () => frappeError(417, "This password is too easy to guess.") });
    renderWithProviders(<AppRoutes />, { route: "/signup" });
    await fillDetails();
    expect(await screen.findByText("This password is too easy to guess.")).toBeInTheDocument();
  });

  it("returns to email verification when the ticket expired on the server", async () => {
    saveSignupTicket(TOKEN, "asha@example.com", 600);
    mockFrappe({ [SIGNUP]: () => frappeError(401, "Your verification has expired.", "AuthenticationError") });
    renderWithProviders(<AppRoutes />, { route: "/signup" });
    await fillDetails();
    expect(await screen.findByLabelText("Email")).toBeInTheDocument();
    expect(loadSignupTicket()).toBeNull();
  });
});
