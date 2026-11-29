import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PasswordLoginForm } from "@/components/PasswordLoginForm";
import { SocialLogin } from "@/components/SocialLogin";
import { Alert, Button, TextField } from "@/components/ui";
import { frappeError, mockFrappe, ok } from "@/test/frappe-mock";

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
    const api = mockFrappe({ login: () => ok("No App") });
    render(<PasswordLoginForm onSuccess={onSuccess} />);
    await userEvent.type(screen.getByLabelText("Email"), "  Asha@Example.COM ");
    await userEvent.type(screen.getByLabelText("Password"), "secret-pass");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(api.callsTo("login")[0].data).toEqual({ usr: "asha@example.com", pwd: "secret-pass" });
  });
});

describe("SocialLogin (Frappe Social Login Key)", () => {
  const PROVIDERS = "pyaarepets.api.auth.get_social_login_providers";

  it("renders nothing when no provider is configured", async () => {
    const api = mockFrappe({ [PROVIDERS]: () => ok([]) });
    const { container } = render(<SocialLogin redirectTo="/profile" />);
    await waitFor(() => expect(api.calls).toHaveLength(1));
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing when the request fails", async () => {
    const api = mockFrappe({ [PROVIDERS]: () => ({ status: 500, body: {} }) });
    const { container } = render(<SocialLogin redirectTo="/profile" />);
    await waitFor(() => expect(api.calls).toHaveLength(1));
    expect(container).toBeEmptyDOMElement();
  });

  it("links to Frappe's Google authorize URL and passes the redirect", async () => {
    const api = mockFrappe({
      [PROVIDERS]: () => ok([{ name: "google", label: "Google", auth_url: "https://accounts.google.com/o?x=1" }]),
    });
    render(<SocialLogin redirectTo="/profile?tab=1" />);
    const link = await screen.findByRole("link", { name: "Continue with Google" });
    expect(link).toHaveAttribute("href", "https://accounts.google.com/o?x=1");
    expect(api.calls[0]).toMatchObject({ httpMethod: "GET", data: { redirect_to: "/profile?tab=1" } });
  });
});

describe("ui primitives", () => {
  it("TextField links label, error and aria-invalid", () => {
    render(<TextField label="City" error="Required" />);
    const input = screen.getByLabelText("City");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Required");
  });

  it("TextField shows hint when there is no error", () => {
    render(<TextField label="City" hint="Where you live" />);
    expect(screen.getByLabelText("City")).toHaveAccessibleDescription("Where you live");
  });

  it("Button is disabled and busy while loading", () => {
    render(<Button loading>Save</Button>);
    const btn = screen.getByRole("button", { name: "Save" });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
  });

  it("Alert uses role=alert for errors and role=status otherwise", () => {
    render(
      <>
        <Alert>Bad</Alert>
        <Alert tone="success">Good</Alert>
      </>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Bad");
    expect(screen.getByRole("status")).toHaveTextContent("Good");
  });
});
