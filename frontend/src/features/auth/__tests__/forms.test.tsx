import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PasswordLoginForm } from "@/features/auth/components/PasswordLoginForm";
import { SocialLogin } from "@/features/auth/components/SocialLogin";
import { frappeError, mockFrappe, ok } from "@/test/frappe-mock";
import { renderWithProviders as render } from "@/test/render";

const EXISTS = "pyaarepets.api.auth.account_exists";

describe("PasswordLoginForm (Frappe built-in login)", () => {
  it("requires email and password", async () => {
    const api = mockFrappe({});
    render(<PasswordLoginForm onSuccess={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();
    expect(screen.getByText("Enter your password.")).toBeInTheDocument();
    expect(api.calls).toHaveLength(0);
  });

  it("says which field is wrong", async () => {
    const api = mockFrappe({});
    render(<PasswordLoginForm onSuccess={vi.fn()} />);
    await userEvent.type(screen.getByLabelText("Email"), "not-an-email");
    await userEvent.type(screen.getByLabelText("Password"), "secret-pass");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();
    expect(screen.queryByText("Enter your password.")).not.toBeInTheDocument();
    expect(api.calls).toHaveLength(0);
  });

  const INVALID = () => ({ status: 401, body: { message: "Invalid login credentials", exc_type: "AuthenticationError" } });
  async function failLogin(api: ReturnType<typeof mockFrappe>) {
    render(<PasswordLoginForm onSuccess={vi.fn()} />);
    await userEvent.type(screen.getByLabelText("Email"), " A@B.co ");
    await userEvent.type(screen.getByLabelText("Password"), "wrong");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    return api;
  }

  it("says the password is wrong when the account exists", async () => {
    const api = await failLogin(mockFrappe({ login: INVALID, [EXISTS]: () => ok({ exists: true }) }));
    expect(await screen.findByText("Incorrect email or password.")).toBeInTheDocument();
    expect(api.callsTo(EXISTS)[0].data).toMatchObject({ email: "a@b.co" });
    expect(screen.queryByText(/No account found/)).not.toBeInTheDocument();
  });

  it("says there is no account, with a sign-up link, when the email is unknown", async () => {
    await failLogin(mockFrappe({ login: INVALID, [EXISTS]: () => ok({ exists: false }) }));
    expect(await screen.findByText(/No account found for this email\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/signup");
    expect(screen.queryByText("Incorrect email or password.")).not.toBeInTheDocument();
  });

  it("falls back to the usual message when the account check fails", async () => {
    await failLogin(mockFrappe({ login: INVALID, [EXISTS]: () => frappeError(429, "Too many requests") }));
    expect(await screen.findByText("Incorrect email or password.")).toBeInTheDocument();
  });

  it("says a disabled account is disabled", async () => {
    const api = await failLogin(
      mockFrappe({ login: () => ({ status: 401, body: { message: "User disabled or missing" } }) }),
    );
    expect(await screen.findByText("This account is disabled. Please contact support.")).toBeInTheDocument();
    expect(api.callsTo(EXISTS)).toHaveLength(0);
  });

  it("shows Frappe's own message for a locked account", async () => {
    await failLogin(
      mockFrappe({
        login: () => frappeError(403, "Your account has been locked and will resume after 60 seconds", "SecurityException"),
      }),
    );
    expect(await screen.findByText("Your account has been locked and will resume after 60 seconds")).toBeInTheDocument();
  });

  it("calls /api/method/login with lower-cased email and reports success", async () => {
    const onSuccess = vi.fn();
    const api = mockFrappe({ login: () => ({ status: 200, body: { message: "No App", home_page: "/me" } }) });
    render(<PasswordLoginForm onSuccess={onSuccess} />);
    await userEvent.type(screen.getByLabelText("Email"), "  Asha@Example.COM ");
    await userEvent.type(screen.getByLabelText("Password"), "secret-pass");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith({ deskUser: false, homePage: "/me" }));
    expect(api.callsTo("login")[0].data).toMatchObject({ usr: "asha@example.com", pwd: "secret-pass" });
  });

  it("reports staff (Desk) logins so the page can send them to /app", async () => {
    const onSuccess = vi.fn();
    mockFrappe({ login: () => ({ status: 200, body: { message: "Logged In", home_page: "/app" } }) });
    render(<PasswordLoginForm onSuccess={onSuccess} />);
    await userEvent.type(screen.getByLabelText("Email"), "staff@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "secret-pass");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith({ deskUser: true, homePage: "/app" }));
  });
});

describe("SocialLogin (Frappe Social Login Key)", () => {
  const PROVIDERS = "pyaarepets.api.auth.get_social_login_providers";

  it("renders nothing when no provider is configured", async () => {
    const api = mockFrappe({ [PROVIDERS]: () => ok([]) });
    render(<SocialLogin redirectTo="/my-profile" />);
    await waitFor(() => expect(api.calls).toHaveLength(1));
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("renders nothing when the request fails", async () => {
    const api = mockFrappe({ [PROVIDERS]: () => ({ status: 500, body: {} }) });
    render(<SocialLogin redirectTo="/my-profile" />);
    await waitFor(() => expect(api.calls.length).toBeGreaterThanOrEqual(1));
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("links to Frappe's Google authorize URL and passes the redirect", async () => {
    const api = mockFrappe({
      [PROVIDERS]: () => ok([{ name: "google", label: "Google", auth_url: "https://accounts.google.com/o?x=1" }]),
    });
    render(<SocialLogin redirectTo="/my-profile?tab=1" />);
    const link = await screen.findByRole("link", { name: "Continue with Google" });
    expect(link).toHaveAttribute("href", "https://accounts.google.com/o?x=1");
    expect(api.calls[0]).toMatchObject({ httpMethod: "GET", data: { redirect_to: "/my-profile?tab=1" } });
  });
});
