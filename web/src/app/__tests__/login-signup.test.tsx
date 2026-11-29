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
const sent = ok({ sent: true, mobile_no: "+919876543210", expires_in: 300, resend_after: 30 });

async function enterOtp(submit: string) {
  await userEvent.type(screen.getByLabelText("Mobile number"), "9876543210");
  await userEvent.click(screen.getByRole("button", { name: "Get OTP" }));
  await userEvent.type(await screen.findByLabelText("6-digit code"), "123456");
  await userEvent.click(screen.getByRole("button", { name: submit }));
}

describe("Login page", () => {
  beforeEach(() => resetNav("next=%2Fprofile%3Ftab%3D1"));

  it("logs an existing user in with OTP and goes to `next`", async () => {
    mockFrappe({ [PROVIDERS]: () => ok([]), [SEND]: () => sent, [VERIFY]: () => ok({ status: "logged_in", user: "u" }) });
    render(<LoginClient />);
    await enterOtp("Verify & log in");
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/profile?tab=1"));
  });

  it("ignores an unsafe `next` parameter", async () => {
    resetNav("next=https%3A%2F%2Fevil.example");
    mockFrappe({ [PROVIDERS]: () => ok([]), [SEND]: () => sent, [VERIFY]: () => ok({ status: "logged_in", user: "u" }) });
    render(<LoginClient />);
    await enterOtp("Verify & log in");
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/profile"));
  });

  it("sends a new number to signup with the verified ticket", async () => {
    mockFrappe({
      [PROVIDERS]: () => ok([]),
      [SEND]: () => sent,
      [VERIFY]: () =>
        ok({ status: "signup_required", signup_token: "t".repeat(43), expires_in: 600, mobile_no: "+919876543210" }),
    });
    render(<LoginClient />);
    await enterOtp("Verify & log in");
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/signup?next=%2Fprofile%3Ftab%3D1"));
    expect(loadSignupTicket()).toMatchObject({ token: "t".repeat(43), mobile: "+919876543210" });
  });

  it("switches to email & password and logs in", async () => {
    const api = mockFrappe({ [PROVIDERS]: () => ok([]), login: () => ok("No App") });
    render(<LoginClient />);
    await userEvent.click(screen.getByRole("tab", { name: "Email & password" }));
    expect(screen.getByRole("tab", { name: "Email & password" })).toHaveAttribute("aria-selected", "true");
    await userEvent.type(screen.getByLabelText("Email"), "a@b.co");
    await userEvent.type(screen.getByLabelText("Password"), "pw-123456");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/profile?tab=1"));
    expect(api.callsTo("login")).toHaveLength(1);
  });

  it("shows Google when Frappe has it configured", async () => {
    mockFrappe({ [PROVIDERS]: () => ok([{ name: "google", label: "Google", auth_url: "https://accounts.google.com/x" }]) });
    render(<LoginClient />);
    expect(await screen.findByRole("link", { name: "Continue with Google" })).toBeInTheDocument();
  });

  it("links to signup", () => {
    mockFrappe({ [PROVIDERS]: () => ok([]) });
    render(<LoginClient />);
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/signup");
  });
});

describe("Signup page", () => {
  beforeEach(() => resetNav());

  it("starts with mobile verification when there is no ticket", async () => {
    mockFrappe({});
    render(<SignupClient />);
    expect(await screen.findByLabelText("Mobile number")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Create your account" })).toBeInTheDocument();
  });

  it("logs straight in if the verified number already has an account", async () => {
    mockFrappe({ [SEND]: () => sent, [VERIFY]: () => ok({ status: "logged_in", user: "u" }) });
    render(<SignupClient />);
    await screen.findByLabelText("Mobile number");
    await enterOtp("Verify mobile");
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/profile"));
  });

  it("verifies OTP then shows the details form", async () => {
    mockFrappe({
      [SEND]: () => sent,
      [VERIFY]: () =>
        ok({ status: "signup_required", signup_token: "t".repeat(43), expires_in: 600, mobile_no: "+919876543210" }),
    });
    render(<SignupClient />);
    await screen.findByLabelText("Mobile number");
    await enterOtp("Verify mobile");
    expect(await screen.findByRole("heading", { name: "Tell us about you" })).toBeInTheDocument();
    expect(screen.getByText(/\+91 98765 43210 verified/)).toBeInTheDocument();
  });

  it("validates the details form and clears errors as the user fixes them", async () => {
    saveSignupTicket("t".repeat(43), "+919876543210", 600);
    const api = mockFrappe({});
    render(<SignupClient />);
    await userEvent.click(await screen.findByRole("button", { name: "Create account" }));
    expect(screen.getByText("Enter your full name (2–80 characters).")).toBeInTheDocument();
    expect(screen.getByText("Please accept to continue.")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Full name"), "Asha");
    expect(screen.queryByText("Enter your full name (2–80 characters).")).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Email (optional)"), "bad");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByText("Enter a valid email or leave it empty.")).toBeInTheDocument();
    expect(api.calls).toHaveLength(0);
  });

  it("creates the account with the right payload and redirects", async () => {
    saveSignupTicket("t".repeat(43), "+919876543210", 600);
    const api = mockFrappe({ [SIGNUP]: () => ok({ status: "logged_in", user: "u" }) });
    render(<SignupClient />);
    await userEvent.click(await screen.findByText("Service Provider"));
    await userEvent.type(screen.getByLabelText("Full name"), "  Ravi   Shah ");
    await userEvent.type(screen.getByLabelText("Email (optional)"), "Ravi@Example.com");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/profile"));
    expect(api.callsTo(SIGNUP)[0].data).toEqual({
      signup_token: "t".repeat(43),
      full_name: "Ravi Shah",
      account_type: "Service Provider",
      email: "ravi@example.com",
      accept_terms: 1,
    });
    expect(loadSignupTicket()).toBeNull();
  });

  it("shows server validation errors (e.g. email taken)", async () => {
    saveSignupTicket("t".repeat(43), "+919876543210", 600);
    mockFrappe({ [SIGNUP]: () => frappeError(417, "An account with this email already exists. Please log in instead.") });
    render(<SignupClient />);
    await userEvent.type(await screen.findByLabelText("Full name"), "Asha");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("An account with this email already exists. Please log in instead.")).toBeInTheDocument();
  });

  it("returns to mobile verification when the ticket has expired on the server", async () => {
    saveSignupTicket("t".repeat(43), "+919876543210", 600);
    mockFrappe({ [SIGNUP]: () => frappeError(401, "Your verification has expired.", "AuthenticationError") });
    render(<SignupClient />);
    await userEvent.type(await screen.findByLabelText("Full name"), "Asha");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByLabelText("Mobile number")).toBeInTheDocument();
    expect(loadSignupTicket()).toBeNull();
  });
});
