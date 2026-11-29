import { render as plainRender, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PasswordLoginForm } from "@/components/PasswordLoginForm";
import { SocialLogin } from "@/components/SocialLogin";
import { Alert, Button, TextField } from "@/components/ui";
import { frappeError, mockFrappe, ok } from "@/test/frappe-mock";
import { renderWithProviders as render } from "@/test/render";

describe("PasswordLoginForm (Frappe built-in login)", () => {
  it("requires email and password", async () => {
    const api = mockFrappe({});
    render(<PasswordLoginForm onSuccess={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(screen.getByText("Enter your email and password.")).toBeInTheDocument();
    expect(api.calls).toHaveLength(0);
  });

  it("shows a friendly message on wrong credentials", async () => {
    mockFrappe({ login: () => frappeError(401, "Invalid login credentials", "AuthenticationError") });
    render(<PasswordLoginForm onSuccess={vi.fn()} />);
    await userEvent.type(screen.getByLabelText("Email"), "a@b.co");
    await userEvent.type(screen.getByLabelText("Password"), "wrong");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByText("Incorrect email or password.")).toBeInTheDocument();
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

describe("ui primitives", () => {
  it("TextField links label, error and aria-invalid", () => {
    plainRender(<TextField label="City" error="Required" />);
    const input = screen.getByLabelText("City");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Required");
  });

  it("TextField shows hint when there is no error", () => {
    plainRender(<TextField label="City" hint="Where you live" />);
    expect(screen.getByLabelText("City")).toHaveAccessibleDescription("Where you live");
  });

  it("Button is disabled and busy while loading", () => {
    plainRender(<Button loading>Save</Button>);
    const btn = screen.getByRole("button", { name: "Save" });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
  });

  it("Alert uses role=alert for errors and role=status otherwise", () => {
    plainRender(
      <>
        <Alert>Bad</Alert>
        <Alert tone="success">Good</Alert>
      </>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Bad");
    expect(screen.getByRole("status")).toHaveTextContent("Good");
  });
});
