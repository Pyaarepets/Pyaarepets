import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { hardNavigate } from "@/lib/navigation";
import { fakePushBrowser } from "@/test/push";
import { renderWithProviders } from "@/test/render";
import { ACCOUNT, data, mockFrappe, ok, PROFILE, signedInParent, signedInProvider } from "@/test/frappe-mock";

const P = "pyaarepets.api.profile.";
const HOME = "pyaarepets.api.pets.get_home";
const EMPTY_HOME = { first_name: "Asha", city: "Surat", pets: [], due_reminders: [], enquiry_update: null, unread_notifications: 0 };

describe("signed-in routes", () => {
  it("send guests to sign-in, coming back to the requested page", async () => {
    const api = mockFrappe({ "pyaarepets.api.auth.get_social_login_providers": () => ok([]) });
    renderWithProviders(<AppRoutes />, { route: "/pets" });
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    await waitFor(() =>
      expect(api.callsTo("pyaarepets.api.auth.get_social_login_providers")[0]?.data).toEqual({ redirect_to: "/pets" }),
    );
  });

  it("show the pet parent tabs", async () => {
    signedInParent({ [HOME]: () => ok(EMPTY_HOME) });
    renderWithProviders(<AppRoutes />, { route: "/home" });
    expect(await screen.findByRole("heading", { name: /^Good (morning|afternoon|evening), Asha$/ })).toBeInTheDocument();
    for (const name of ["Home", "Pets", "Find care", "Enquiries", "Account"]) {
      expect(screen.getAllByRole("link", { name }).length).toBeGreaterThan(0);
    }
  });

  it("send business-only accounts to the business pages with business tabs", async () => {
    signedInProvider({ "pyaarepets.api.care.list_categories": () => ok([]) }, null as unknown as string);
    renderWithProviders(<AppRoutes />, { route: "/home" });
    expect(await screen.findByRole("heading", { name: "List your business" })).toBeInTheDocument();
    for (const name of ["Dashboard", "Listing", "Account"]) {
      expect(screen.getAllByRole("link", { name }).length).toBeGreaterThan(0);
    }
    expect(screen.queryByRole("link", { name: "Pets" })).not.toBeInTheDocument();
  });
});

describe("account", () => {
  it("toggles notification preferences on the server", async () => {
    const user = userEvent.setup();
    const api = signedInParent({ [`${P}update_my_profile`]: () => ok({ ...PROFILE, notify_reminders: false }) });
    renderWithProviders(<AppRoutes />, { route: "/account" });
    const reminders = await screen.findByRole("switch", { name: "Reminder emails" });
    expect(reminders).toHaveAttribute("aria-checked", "true");
    await user.click(reminders);
    await waitFor(() => expect(api.callsTo(`${P}update_my_profile`)[0]?.data).toEqual({ notify_reminders: false }));
    expect(screen.queryByText(/Product news/)).not.toBeInTheDocument();
  });

  it("shows the profile, stats and links, and logs out after confirming", async () => {
    const push = fakePushBrowser({ subscribed: true });
    const user = userEvent.setup();
    const api = signedInParent({ logout: () => ok(null) });
    renderWithProviders(<AppRoutes />, { route: "/account" });
    expect(await screen.findByRole("heading", { name: "Asha Patel" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Edit profile" })).toHaveAttribute("href", "/my-profile");
    const stats = within((await screen.findByText("Records")).closest("dl")!);
    expect(stats.getByText("Pets").parentElement).toHaveTextContent("2");
    expect(stats.getByText("Records").parentElement).toHaveTextContent("5");
    expect(stats.getByText("Joined").parentElement).toHaveTextContent("Dec 2026");
    expect(screen.getByRole("link", { name: "Terms & privacy" })).toHaveAttribute("href", "/terms");
    expect(screen.queryByRole("link", { name: /business/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Sign out everywhere/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Log out" }));
    const dialog = screen.getByRole("dialog", { name: "Log out?" });
    expect(dialog).toHaveTextContent("You're logged in as asha@example.com");
    expect(api.callsTo("logout")).toHaveLength(0);
    await user.click(within(dialog).getByRole("button", { name: "Log out" }));
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/sign-in"));
    expect(api.callsTo("logout")[0].httpMethod).toBe("POST");
    expect(push.unsubscribe).toHaveBeenCalled(); // no chat alerts for this account on this device
  });

  it("business accounts see no pet-parent preferences", async () => {
    signedInProvider();
    renderWithProviders(<AppRoutes />, { route: "/account" });
    expect(await screen.findByRole("link", { name: /Your business/ })).toHaveAttribute("href", "/business");
    expect(screen.queryByRole("switch", { name: "Reminder emails" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Profile and password" })).not.toBeInTheDocument();
  });
});

describe("finishing a Google sign-up", () => {
  it("asks for account type, name (from Google) and terms; no password or address; then opens the right home", async () => {
    const user = userEvent.setup();
    const api = signedInParent(
      { [`${P}complete_setup`]: () => ok({ ...ACCOUNT, is_pet_parent: false, is_provider: true }) },
      { is_pet_parent: false, needs_setup: true },
    );
    renderWithProviders(<AppRoutes />, { route: "/home" });
    expect(await screen.findByRole("heading", { name: "Almost done" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Mobile number")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Full name")).toHaveValue(ACCOUNT.full_name);
    await user.click(screen.getByRole("radio", { name: "Pet-care business" }));
    await user.clear(screen.getByLabelText("Full name"));
    await user.type(screen.getByLabelText("Full name"), "Kunal Desai");
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/business"));
    expect(api.callsTo(`${P}complete_setup`)[0].data).toEqual({ full_name: "Kunal Desai", account_type: "Service Provider" });
  });

  it("a new Pet Parent continues to the page they opened", async () => {
    const user = userEvent.setup();
    signedInParent(
      { [`${P}complete_setup`]: () => ok(ACCOUNT), "GET Pet Reminder": () => data([]), "GET Pet": () => data([]) },
      { needs_setup: true },
    );
    renderWithProviders(<AppRoutes />, { route: "/reminders?tab=done" });
    expect(await screen.findByRole("heading", { name: "Almost done" })).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/reminders?tab=done"));
  });
});
