import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LoginClient } from "@/app/login/LoginClient";
import { SignupClient } from "@/app/signup/SignupClient";
import { loadSignupTicket, saveSignupTicket } from "@/lib/signup-ticket";
import { frappeError, mockFrappe, ok } from "@/test/frappe-mock";
import { nav, resetNav } from "@/test/navigation-mock";

vi.mock("next/navigation", async () => (await import("@/test/navigation-mock")).navigationModule());

const SEND = "pyaarepets.api.auth.send_otp";
const VERIFY = "pyaarepets.api.auth.verify_otp";
const SIGNUP = "pyaarepets.api.auth.complete_signup";
const PROVIDERS = "pyaarepets.api.auth.get_social_login_providers";
const sent = (purpose: string) =>
  ok({ sent: true, email: "asha@example.com", purpose, expires_in: 300, resend_after: 30 });
const TOKEN = "t".repeat(43);

async function enterEmailOtp(submit: string) {
  await userEvent.type(screen.getByLabelText("Email"), "asha@example.com");
  await userEvent.click(screen.getByRole("button", { name: "Email me a code" }));
  await userEvent.type(await screen.findByLabelText("6-digit code"), "123456");
  await userEvent.click(screen.getByRole("button", { name: submit }));
}

describe("Login page", () => {
  beforeEach(() => resetNav("next=%2Fprofile%3Ftab%3D1"));

  it("defaults to Pet Parent with Email OTP", () => {
    mockFrappe({ [PROVIDERS]: () => ok([]) });
    render(<LoginClient />);
    expect(screen.getByRole("radio", { name: /Pet Parent/ })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("tab", { name: "Email OTP" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
  });

  it("Service Provider shows coming soon and no login form", async () => {
    mockFrappe({ [PROVIDERS]: () => ok([]) });
    render(<LoginClient />);
    await userEvent.click(screen.getByRole("radio", { name: /Service Provider/ }));
    expect(screen.getByText(/Service Provider login is coming soon/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  });

  it("Mobile OTP is visible but coming soon", async () => {
    const api = mockFrappe({ [PROVIDERS]: () => ok([]) });
    render(<LoginClient />);
    const tab = screen.getByRole("tab", { name: /Mobile OTP/ });
    expect(tab).toHaveTextContent("Soon");
    await userEvent.click(tab);
    expect(screen.getByText(/Login with a mobile OTP is coming soon/)).toBeInTheDocument();
    expect(api.callsTo(SEND)).toHaveLength(0);
  });

  it("logs a Pet Parent in with email OTP and goes to `next`", async () => {
    const api = mockFrappe({
      [PROVIDERS]: () => ok([]),
      [SEND]: () => sent("login"),
      [VERIFY]: () => ok({ status: "logged_in", user: "asha@example.com" }),
    });
    render(<LoginClient />);
    await enterEmailOtp("Verify & log in");
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/profile?tab=1"));
    expect(api.callsTo(SEND)[0].data).toEqual({ email: "asha@example.com", purpose: "login" });
  });

  it("ignores an unsafe `next` parameter", async () => {
    resetNav("next=https%3A%2F%2Fevil.example");
    mockFrappe({
      [PROVIDERS]: () => ok([]),
      [SEND]: () => sent("login"),
      [VERIFY]: () => ok({ status: "logged_in", user: "u" }),
    });
    render(<LoginClient />);
    await enterEmailOtp("Verify & log in");
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/profile"));
  });

  it("unknown email shows the error with a sign-up link", async () => {
    mockFrappe({
      [PROVIDERS]: () => ok([]),
      [SEND]: () => frappeError(404, "No Pet Parent account found for this email. Please sign up first.", "DoesNotExistError"),
    });
    render(<LoginClient />);
    await userEvent.type(screen.getByLabelText("Email"), "new@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Email me a code" }));
    expect(await screen.findByText(/No Pet Parent account found/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create a Pet Parent account" })).toHaveAttribute("href", "/signup");
  });

  it("password tab uses Frappe's built-in login", async () => {
    const api = mockFrappe({ [PROVIDERS]: () => ok([]), login: () => ok("No App") });
    render(<LoginClient />);
    await userEvent.click(screen.getByRole("tab", { name: "Password" }));
    await userEvent.type(screen.getByLabelText("Email"), "a@b.co");
    await userEvent.type(screen.getByLabelText("Password"), "pw-123456");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/profile?tab=1"));
    expect(api.callsTo("login")[0].data).toEqual({ usr: "a@b.co", pwd: "pw-123456" });
  });

  it("shows Google when Frappe has it configured", async () => {
    mockFrappe({ [PROVIDERS]: () => ok([{ name: "google", label: "Google", auth_url: "https://accounts.google.com/x" }]) });
    render(<LoginClient />);
    expect(await screen.findByRole("link", { name: "Continue with Google" })).toBeInTheDocument();
  });
});

describe("Signup page (Pet Parent)", () => {
  beforeEach(() => resetNav());

  it("starts with email verification", async () => {
    mockFrappe({});
    render(<SignupClient />);
    expect(await screen.findByRole("heading", { name: "Create your Pet Parent account" })).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByText(/Service Provider accounts are coming soon/)).toBeInTheDocument();
  });

  it("existing email shows the server error with a login link", async () => {
    mockFrappe({ [SEND]: () => frappeError(417, "An account with this email already exists. Please log in instead.") });
    render(<SignupClient />);
    await userEvent.type(await screen.findByLabelText("Email"), "asha@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Email me a code" }));
    expect(await screen.findByText(/already exists/)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Log in" })[0]).toHaveAttribute("href", "/login");
  });

  it("verifies the email (purpose=signup) then shows the details form", async () => {
    const api = mockFrappe({
      [SEND]: () => sent("signup"),
      [VERIFY]: () => ok({ status: "signup_required", signup_token: TOKEN, expires_in: 600, email: "asha@example.com" }),
    });
    render(<SignupClient />);
    await screen.findByLabelText("Email");
    await enterEmailOtp("Verify email");
    expect(await screen.findByRole("heading", { name: "Tell us about you" })).toBeInTheDocument();
    expect(screen.getByText(/asha@example.com verified/)).toBeInTheDocument();
    expect(api.callsTo(SEND)[0].data).toEqual({ email: "asha@example.com", purpose: "signup" });
    expect(loadSignupTicket()).toMatchObject({ token: TOKEN, email: "asha@example.com" });
  });

  it("validates name, mobile and terms, clearing errors on edit", async () => {
    saveSignupTicket(TOKEN, "asha@example.com", 600);
    const api = mockFrappe({});
    render(<SignupClient />);
    await userEvent.click(await screen.findByRole("button", { name: "Create account" }));
    expect(screen.getByText("Enter your full name (2–80 characters).")).toBeInTheDocument();
    expect(screen.getByText("Enter a valid 10-digit Indian mobile number.")).toBeInTheDocument();
    expect(screen.getByText("Please accept to continue.")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Full name"), "Asha");
    expect(screen.queryByText("Enter your full name (2–80 characters).")).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Mobile number"), "9");
    expect(screen.queryByText("Enter a valid 10-digit Indian mobile number.")).not.toBeInTheDocument();
    expect(screen.getByText(/Mobile verification is coming soon/)).toBeInTheDocument();
    expect(api.calls).toHaveLength(0);
  });

  it("creates the account with the right payload and redirects", async () => {
    saveSignupTicket(TOKEN, "asha@example.com", 600);
    const api = mockFrappe({ [SIGNUP]: () => ok({ status: "logged_in", user: "asha@example.com" }) });
    render(<SignupClient />);
    await userEvent.type(await screen.findByLabelText("Full name"), "  Asha   Patel ");
    await userEvent.type(screen.getByLabelText("Mobile number"), "98765 43210");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/profile"));
    expect(api.callsTo(SIGNUP)[0].data).toEqual({
      signup_token: TOKEN,
      full_name: "Asha Patel",
      mobile_no: "+919876543210",
      accept_terms: 1,
    });
    expect(loadSignupTicket()).toBeNull();
  });

  it("shows server validation errors (e.g. mobile already used)", async () => {
    saveSignupTicket(TOKEN, "asha@example.com", 600);
    mockFrappe({ [SIGNUP]: () => frappeError(417, "This mobile number is already used by another account.") });
    render(<SignupClient />);
    await userEvent.type(await screen.findByLabelText("Full name"), "Asha");
    await userEvent.type(screen.getByLabelText("Mobile number"), "9876543210");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("This mobile number is already used by another account.")).toBeInTheDocument();
  });

  it("returns to email verification when the ticket expired on the server", async () => {
    saveSignupTicket(TOKEN, "asha@example.com", 600);
    mockFrappe({ [SIGNUP]: () => frappeError(401, "Your verification has expired.", "AuthenticationError") });
    render(<SignupClient />);
    await userEvent.type(await screen.findByLabelText("Full name"), "Asha");
    await userEvent.type(screen.getByLabelText("Mobile number"), "9876543210");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByLabelText("Email")).toBeInTheDocument();
    expect(loadSignupTicket()).toBeNull();
  });
});
