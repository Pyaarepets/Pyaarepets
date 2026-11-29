import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProfileClient } from "@/app/profile/ProfileClient";
import { frappeError, mockFrappe, ok, PROFILE } from "@/test/frappe-mock";
import { nav, resetNav } from "@/test/navigation-mock";

vi.mock("next/navigation", async () => (await import("@/test/navigation-mock")).navigationModule());

const GET = "pyaarepets.api.profile.get_my_profile";
const UPDATE = "pyaarepets.api.profile.update_my_profile";
const SET_PW = "pyaarepets.api.profile.set_password";

const withEmail = {
  ...PROFILE,
  email: "asha@example.com",
  login_methods: { mobile_otp: true, email_password: false, google: true },
};

describe("Profile page", () => {
  beforeEach(() => resetNav());

  it("shows the profile header and sign-in methods", async () => {
    mockFrappe({ [GET]: () => ok(PROFILE) });
    render(<ProfileClient />);
    expect(await screen.findByRole("heading", { name: "Asha Patel" })).toBeInTheDocument();
    expect(screen.getByText("Pet Parent")).toBeInTheDocument();
    expect(screen.getByText("AP")).toBeInTheDocument();
    expect(screen.getByLabelText("City")).toHaveValue("Surat");
    // no email yet: Google and password are off and the password form is hidden
    expect(screen.getAllByText("Add an email above to enable")).toHaveLength(2);
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
  });

  it("redirects to login when the session is missing", async () => {
    mockFrappe({ [GET]: () => frappeError(403, "Please log in to continue.", "PermissionError") });
    render(<ProfileClient />);
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/login?next=/profile"));
  });

  it("shows other load errors", async () => {
    mockFrappe({ [GET]: () => frappeError(417, "No PyaarePets profile found for this account.") });
    render(<ProfileClient />);
    expect(await screen.findByText("No PyaarePets profile found for this account.")).toBeInTheDocument();
  });

  it("blocks invalid input on the client", async () => {
    const api = mockFrappe({ [GET]: () => ok(PROFILE) });
    render(<ProfileClient />);
    const pin = await screen.findByLabelText("Pincode");
    await userEvent.type(pin, "12ab345");
    expect(pin).toHaveValue("12345"); // digits only
    await userEvent.clear(screen.getByLabelText("Full name"));
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByText("Enter a valid 6-digit pincode.")).toBeInTheDocument();
    expect(screen.getByText("Enter your full name (2–80 characters).")).toBeInTheDocument();
    expect(api.callsTo(UPDATE)).toHaveLength(0);
  });

  it("sends only changed fields and shows the saved profile", async () => {
    const api = mockFrappe({
      [GET]: () => ok(PROFILE),
      [UPDATE]: (data) => ok({ ...PROFILE, ...data, login_methods: { ...PROFILE.login_methods, google: true } }),
    });
    render(<ProfileClient />);
    await userEvent.type(await screen.findByLabelText("Pincode"), "395007");
    await userEvent.selectOptions(screen.getByLabelText("Preferred language"), "Gujarati");
    await userEvent.type(screen.getByLabelText("Email"), "Asha@Example.com");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Profile saved.")).toBeInTheDocument();
    expect(api.callsTo(UPDATE)[0].data).toEqual({
      pincode: "395007",
      preferred_language: "Gujarati",
      email: "asha@example.com",
    });
  });

  it("reports when nothing changed", async () => {
    const api = mockFrappe({ [GET]: () => ok(PROFILE) });
    render(<ProfileClient />);
    await userEvent.click(await screen.findByRole("button", { name: "Save changes" }));
    expect(screen.getByText("Nothing to update.")).toBeInTheDocument();
    expect(api.callsTo(UPDATE)).toHaveLength(0);
  });

  it("does not allow removing an email", async () => {
    mockFrappe({ [GET]: () => ok(withEmail) });
    render(<ProfileClient />);
    await userEvent.clear(await screen.findByLabelText("Email"));
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByText("Email can't be removed once added.")).toBeInTheDocument();
  });

  it("shows server errors on save", async () => {
    mockFrappe({ [GET]: () => ok(PROFILE), [UPDATE]: () => frappeError(417, "This email is already linked to another account.") });
    render(<ProfileClient />);
    await userEvent.type(await screen.findByLabelText("Email"), "taken@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("This email is already linked to another account.")).toBeInTheDocument();
  });

  it("sets a first password (no current password needed)", async () => {
    const api = mockFrappe({ [GET]: () => ok(withEmail), [SET_PW]: () => ok({ ok: true }) });
    render(<ProfileClient />);
    expect(await screen.findByRole("heading", { name: "Set a password" })).toBeInTheDocument();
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

  it("changing a password requires the current one and maps 401 to a clear message", async () => {
    const hasPw = { ...withEmail, has_password: true, login_methods: { ...withEmail.login_methods, email_password: true } };
    const api = mockFrappe({
      [GET]: () => ok(hasPw),
      [SET_PW]: () => frappeError(401, "Incorrect password", "AuthenticationError"),
    });
    render(<ProfileClient />);
    const methods = (await screen.findByRole("heading", { name: "Sign-in methods" })).closest("div")!;
    expect(within(methods).getAllByText("On")).toHaveLength(3);
    await userEvent.type(screen.getByLabelText("Current password"), "old-password");
    await userEvent.type(screen.getByLabelText("New password"), "new-password-1");
    await userEvent.type(screen.getByLabelText("Confirm new password"), "new-password-1");
    await userEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("Current password is incorrect.")).toBeInTheDocument();
    expect(api.callsTo(SET_PW)[0].data).toEqual({ new_password: "new-password-1", current_password: "old-password" });
  });

  it("logs out through Frappe and returns to login", async () => {
    const api = mockFrappe({ [GET]: () => ok(PROFILE), logout: () => ok(null) });
    render(<ProfileClient />);
    await userEvent.click(await screen.findByRole("button", { name: "Log out" }));
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/login"));
    expect(api.callsTo("logout")[0].httpMethod).toBe("POST");
  });
});
