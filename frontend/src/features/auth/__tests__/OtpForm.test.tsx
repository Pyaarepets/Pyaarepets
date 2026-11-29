import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { OtpForm } from "@/features/auth/components/OtpForm";
import { frappeError, mockFrappe, ok } from "@/test/frappe-mock";
import { renderWithProviders as render } from "@/test/render";

const SEND = "pyaarepets.api.auth.send_otp";
const VERIFY = "pyaarepets.api.auth.verify_otp";
const sent = (purpose = "login") =>
  ok({ sent: true, email: "asha@example.com", purpose, expires_in: 300, resend_after: 30 });

async function requestCode(email = "Asha@Example.com ") {
  await userEvent.type(screen.getByLabelText("Email"), email);
  await userEvent.click(screen.getByRole("button", { name: "Email me a code" }));
}

describe("OtpForm (email OTP)", () => {
  it("rejects an invalid email without calling the server", async () => {
    const api = mockFrappe({});
    render(<OtpForm purpose="login" onVerified={vi.fn()} />);
    await requestCode("not-an-email");
    expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();
    expect(api.calls).toHaveLength(0);
  });

  it.each(["login", "signup"] as const)("sends the normalised email with purpose=%s", async (purpose) => {
    const api = mockFrappe({ [SEND]: () => sent(purpose) });
    render(<OtpForm purpose={purpose} onVerified={vi.fn()} />);
    await requestCode();
    expect(await screen.findByLabelText("6-digit code")).toBeInTheDocument();
    expect(api.callsTo(SEND)[0]).toMatchObject({ httpMethod: "POST", data: { email: "asha@example.com", purpose } });
    expect(screen.getByText("asha@example.com")).toBeInTheDocument();
    expect(screen.getByText(/Resend code in 30s/)).toBeInTheDocument();
  });

  it("shows server errors and the optional footer (e.g. unknown account)", async () => {
    mockFrappe({ [SEND]: () => frappeError(404, "No Pet Parent account found for this email. Please sign up first.", "DoesNotExistError") });
    render(<OtpForm purpose="login" onVerified={vi.fn()} footer={<a href="/signup">Create a Pet Parent account</a>} />);
    await requestCode();
    expect(await screen.findByText("No Pet Parent account found for this email. Please sign up first.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create a Pet Parent account" })).toBeInTheDocument();
  });

  it("hides the footer when there is no error", () => {
    mockFrappe({});
    render(<OtpForm purpose="login" onVerified={vi.fn()} footer={<span>footer</span>} />);
    expect(screen.queryByText("footer")).not.toBeInTheDocument();
  });

  it("validates the code, shows wrong-code errors, then reports success", async () => {
    let attempt = 0;
    const onVerified = vi.fn();
    const api = mockFrappe({
      [SEND]: () => sent(),
      [VERIFY]: () =>
        ++attempt === 1
          ? frappeError(401, "Incorrect or expired code. Please try again.", "AuthenticationError")
          : ok({ status: "logged_in", user: "asha@example.com" }),
    });
    render(<OtpForm purpose="login" submitLabel="Verify" onVerified={onVerified} />);
    await requestCode();
    const code = await screen.findByLabelText("6-digit code");

    await userEvent.type(code, "12");
    await userEvent.click(screen.getByRole("button", { name: "Verify" }));
    expect(screen.getByText("Enter the 6-digit code.")).toBeInTheDocument();

    await userEvent.clear(code);
    await userEvent.type(code, "1a2b3c4d5e6f7");
    expect(code).toHaveValue("123456");
    await userEvent.click(screen.getByRole("button", { name: "Verify" }));
    expect(await screen.findByText("Incorrect or expired code. Please try again.")).toBeInTheDocument();
    expect(code).toHaveValue("");

    await userEvent.type(code, "654321");
    await userEvent.click(screen.getByRole("button", { name: "Verify" }));
    await waitFor(() =>
      expect(onVerified).toHaveBeenCalledWith({ status: "logged_in", user: "asha@example.com" }, "asha@example.com"),
    );
    expect(api.callsTo(VERIFY)[1].data).toEqual({ email: "asha@example.com", otp: "654321" });
  });

  it("lets the user change the email", async () => {
    mockFrappe({ [SEND]: () => sent() });
    render(<OtpForm purpose="login" onVerified={vi.fn()} />);
    await requestCode();
    await userEvent.click(await screen.findByRole("button", { name: "Change" }));
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
  });
});
