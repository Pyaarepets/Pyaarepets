import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { hardNavigate } from "@/lib/navigation";
import { renderWithProviders } from "@/test/render";
import { mockFrappe, ok, PROFILE, signedInParent } from "@/test/frappe-mock";

const P = "pyaarepets.api.profile.";
const HOME = "pyaarepets.api.pets.get_home";
const EMPTY_HOME = { first_name: "Asha", city: "Surat", pets: [], due_reminders: [], enquiry_update: null, unread_notifications: 0 };

describe("signed-in routes", () => {
  it("send guests to sign-in", async () => {
    const api = mockFrappe({ "pyaarepets.api.auth.get_social_login_providers": () => ok([]) });
    renderWithProviders(<AppRoutes />, { route: "/pets" });
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    // Google sign-in comes back to the page the guest asked for.
    await waitFor(() =>
      expect(api.callsTo("pyaarepets.api.auth.get_social_login_providers")[0]?.data).toEqual({ redirect_to: "/pets" }),
    );
  });

  it("send a Pet Parent without privacy choices to onboarding first", async () => {
    signedInParent({}, { onboarding_complete: false, privacy_accepted_on: null });
    renderWithProviders(<AppRoutes />, { route: "/home" });
    expect(await screen.findByRole("heading", { name: "Set up your account" })).toBeInTheDocument();
  });

  it("show the app shell navigation once onboarded", async () => {
    signedInParent({ [HOME]: () => ok(EMPTY_HOME) });
    renderWithProviders(<AppRoutes />, { route: "/home" });
    expect(await screen.findByRole("heading", { name: "Hi Asha" })).toBeInTheDocument();
    for (const name of ["Home", "Pets", "Find care", "Enquiries", "Account"]) {
      expect(screen.getAllByRole("link", { name }).length).toBeGreaterThan(0);
    }
  });
});

describe("onboarding (PP-01)", () => {
  it("validates both steps, never pre-ticks consent, and records the choices", async () => {
    const user = userEvent.setup();
    const api = signedInParent(
      {
        [`${P}complete_onboarding`]: () => ok({ ...PROFILE, onboarding_complete: true }),
        [HOME]: () => ok(EMPTY_HOME),
      },
      { onboarding_complete: false, city: null },
    );
    renderWithProviders(<AppRoutes />, { route: "/onboarding" });

    await user.click(await screen.findByRole("button", { name: "Continue" }));
    expect(screen.getByLabelText("City")).toHaveAccessibleDescription("Choose your city");
    await user.selectOptions(screen.getByLabelText("City"), "Surat");
    await user.click(screen.getByRole("button", { name: "Continue" }));

    const boxes = screen.getAllByRole("checkbox");
    expect(boxes.every((b) => !(b as HTMLInputElement).checked)).toBe(true);
    await user.click(screen.getByRole("button", { name: "Finish setup" }));
    expect(screen.getByText(/Two agreements are needed to continue/)).toBeInTheDocument();
    expect(api.callsTo(`${P}complete_onboarding`)).toHaveLength(0);

    await user.click(screen.getByLabelText(/I agree to the Terms of use/));
    await user.click(screen.getByLabelText(/I agree to PyaarePets using my data/));
    await user.click(screen.getByRole("button", { name: "Finish setup" }));
    await waitFor(() => expect(api.callsTo(`${P}complete_onboarding`)).toHaveLength(1));
    expect(api.callsTo(`${P}complete_onboarding`)[0].data).toEqual({
      full_name: "Asha Patel",
      city: "Surat",
      accept_terms: true,
      accept_privacy: true,
      marketing_consent: false,
    });
    expect(await screen.findByRole("heading", { name: "Hi Asha" })).toBeInTheDocument();
  });
});

describe("account (PP-16)", () => {
  it("toggles preferences on the server", async () => {
    const user = userEvent.setup();
    const api = signedInParent({ [`${P}update_my_profile`]: () => ok({ ...PROFILE, notify_reminders: false }) });
    renderWithProviders(<AppRoutes />, { route: "/account" });
    const reminders = await screen.findByRole("switch", { name: "Reminder emails" });
    expect(reminders).toHaveAttribute("aria-checked", "true");
    await user.click(reminders);
    await waitFor(() => expect(api.callsTo(`${P}update_my_profile`)[0]?.data).toEqual({ notify_reminders: false }));
    await waitFor(() => expect(screen.getByRole("switch", { name: "Reminder emails" })).toHaveAttribute("aria-checked", "false"));
  });

  it("signs out other sessions and logs out", async () => {
    const user = userEvent.setup();
    const api = signedInParent({ [`${P}sign_out_everywhere`]: () => ok({ ok: true }), logout: () => ok(null) });
    renderWithProviders(<AppRoutes />, { route: "/account" });
    await user.click(await screen.findByRole("button", { name: "Sign out everywhere else" }));
    expect(await screen.findByText("You're signed out on all other devices.")).toBeInTheDocument();
    expect(api.callsTo(`${P}sign_out_everywhere`)).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Log out" }));
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/sign-in"));
  });

  it("links to listing a business, or to the user's business", async () => {
    signedInParent({}, { business: "SP-2026-00001" });
    renderWithProviders(<AppRoutes />, { route: "/account" });
    expect(await screen.findByRole("link", { name: /Your business/ })).toHaveAttribute("href", "/business");
  });
});
