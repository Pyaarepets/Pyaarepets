import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { OtpForm } from "@/components/OtpForm";
import { frappeError, mockFrappe, ok } from "@/test/frappe-mock";

const SEND = "pyaarepets.api.auth.send_otp";
const VERIFY = "pyaarepets.api.auth.verify_otp";
const sent = ok({ sent: true, mobile_no: "+919876543210", expires_in: 300, resend_after: 30 });

describe("OtpForm", () => {
  it("rejects an invalid mobile number without calling the server", async () => {
    const api = mockFrappe({});
    render(<OtpForm onVerified={vi.fn()} />);
    await userEvent.type(screen.getByLabelText("Mobile number"), "12345");
    await userEvent.click(screen.getByRole("button", { name: "Get OTP" }));
    expect(screen.getByText("Enter a valid 10-digit Indian mobile number.")).toBeInTheDocument();
    expect(api.calls).toHaveLength(0);
  });

  it("sends the normalised number and moves to the code step", async () => {
    const api = mockFrappe({ [SEND]: () => sent });
    render(<OtpForm onVerified={vi.fn()} />);
    await userEvent.type(screen.getByLabelText("Mobile number"), "98765 43210");
    await userEvent.click(screen.getByRole("button", { name: "Get OTP" }));
    expect(await screen.findByLabelText("6-digit code")).toBeInTheDocument();
    expect(api.callsTo(SEND)[0]).toMatchObject({ httpMethod: "POST", data: { mobile_no: "+919876543210" } });
    expect(screen.getByText("+91 98765 43210")).toBeInTheDocument();
    expect(screen.getByText(/Resend code in 30s/)).toBeInTheDocument();
  });

  it("shows the server error when sending fails (e.g. rate limit)", async () => {
    mockFrappe({ [SEND]: () => frappeError(429, "Please wait 30 seconds before requesting another OTP.") });
    render(<OtpForm onVerified={vi.fn()} />);
    await userEvent.type(screen.getByLabelText("Mobile number"), "9876543210");
    await userEvent.click(screen.getByRole("button", { name: "Get OTP" }));
    expect(await screen.findByText("Please wait 30 seconds before requesting another OTP.")).toBeInTheDocument();
  });

  it("validates the code, shows wrong-OTP errors, then reports success", async () => {
    let attempt = 0;
    const onVerified = vi.fn();
    const api = mockFrappe({
      [SEND]: () => sent,
      [VERIFY]: () =>
        ++attempt === 1
          ? frappeError(401, "Incorrect or expired OTP. Please try again.", "AuthenticationError")
          : ok({ status: "logged_in", user: "u@x.com" }),
    });
    render(<OtpForm submitLabel="Verify" onVerified={onVerified} />);
    await userEvent.type(screen.getByLabelText("Mobile number"), "9876543210");
    await userEvent.click(screen.getByRole("button", { name: "Get OTP" }));
    const code = await screen.findByLabelText("6-digit code");

    await userEvent.type(code, "12");
    await userEvent.click(screen.getByRole("button", { name: "Verify" }));
    expect(screen.getByText("Enter the 6-digit code.")).toBeInTheDocument();

    await userEvent.clear(code);
    await userEvent.type(code, "1a2b3c4d5e6f7"); // non-digits stripped, max 6
    expect(code).toHaveValue("123456");
    await userEvent.click(screen.getByRole("button", { name: "Verify" }));
    expect(await screen.findByText("Incorrect or expired OTP. Please try again.")).toBeInTheDocument();
    expect(code).toHaveValue("");

    await userEvent.type(code, "654321");
    await userEvent.click(screen.getByRole("button", { name: "Verify" }));
    await waitFor(() =>
      expect(onVerified).toHaveBeenCalledWith({ status: "logged_in", user: "u@x.com" }, "+919876543210"),
    );
    expect(api.callsTo(VERIFY)[1].data).toEqual({ mobile_no: "+919876543210", otp: "654321" });
  });

  it("lets the user change the number", async () => {
    mockFrappe({ [SEND]: () => sent });
    render(<OtpForm onVerified={vi.fn()} />);
    await userEvent.type(screen.getByLabelText("Mobile number"), "9876543210");
    await userEvent.click(screen.getByRole("button", { name: "Get OTP" }));
    await userEvent.click(await screen.findByRole("button", { name: "Change" }));
    expect(screen.getByLabelText("Mobile number")).toBeInTheDocument();
  });

  it("shows the development-mode SMS notice outside production", async () => {
    mockFrappe({ [SEND]: () => sent });
    render(<OtpForm onVerified={vi.fn()} />);
    await userEvent.type(screen.getByLabelText("Mobile number"), "9876543210");
    await userEvent.click(screen.getByRole("button", { name: "Get OTP" }));
    expect(await screen.findByText(/no SMS gateway is configured yet/)).toBeInTheDocument();
  });
});
