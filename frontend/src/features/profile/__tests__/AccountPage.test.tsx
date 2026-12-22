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
    const main = screen.getAllByRole("navigation", { name: "Main" })[0];
    expect(within(main).getAllByRole("link").map((link) => link.textContent)).toEqual(["Home", "Pets", "Find care", "Inbox", "Account"]);
    expect(within(main).getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
  });

  it("send business-only accounts to the business pages with business tabs", async () => {
    signedInProvider({ "pyaarepets.api.care.list_categories": () => ok([]) }, null as unknown as string);
    renderWithProviders(<AppRoutes />, { route: "/home" });
    expect(await screen.findByRole("heading", { name: "List your business" })).toBeInTheDocument();
    const main = screen.getAllByRole("navigation", { name: "Main" })[0];
    expect(within(main).getAllByRole("link").map((link) => link.textContent)).toEqual(["Dashboard", "Inbox", "Reports", "Account"]);
    expect(screen.queryByRole("link", { name: "Pets" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Listing" })).not.toBeInTheDocument();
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

  it("deletes the account after typing DELETE: deactivated now, confirmation emailed", async () => {
    const push = fakePushBrowser({ subscribed: true });
    const user = userEvent.setup();
    const api = signedInParent({ [`${P}request_account_deletion`]: () => ok({ ok: true }) });
    renderWithProviders(<AppRoutes />, { route: "/account" });
    await user.click(await screen.findByRole("button", { name: "Delete my account" }));
    const dialog = screen.getByRole("dialog", { name: "Delete your account?" });
    expect(dialog).toHaveTextContent("our team deletes your profile, pets, health records and chats. This can't be undone.");
    await user.click(within(dialog).getByRole("button", { name: "Delete my account" }));
    expect(within(dialog).getByLabelText("Type DELETE to confirm")).toHaveAccessibleDescription("Type DELETE to confirm.");
    expect(api.callsTo(`${P}request_account_deletion`)).toHaveLength(0);
    await user.type(within(dialog).getByLabelText("Type DELETE to confirm"), "delete");
    await user.click(within(dialog).getByRole("button", { name: "Delete my account" }));
    const done = await screen.findByRole("dialog", { name: "Account deactivated" });
    expect(done).toHaveTextContent("We've emailed asha@example.com a link to confirm.");
    expect(api.callsTo(`${P}request_account_deletion`)[0]).toMatchObject({ httpMethod: "POST", data: { confirm: "delete" } });
    expect(push.unsubscribe).toHaveBeenCalled();
    await user.click(within(done).getByRole("button", { name: "OK" }));
    expect(hardNavigate).toHaveBeenCalledWith("/");
  });

  it("business accounts are told their listing is taken down", async () => {
    const user = userEvent.setup();
    signedInProvider({});
    renderWithProviders(<AppRoutes />, { route: "/account" });
    await user.click(await screen.findByRole("button", { name: "Delete my account" }));
    expect(screen.getByRole("dialog", { name: "Delete your account?" })).toHaveTextContent(
      "our team deletes your account and chats, and your listing is taken down.",
    );
  });

  it("business accounts see no pet-parent preferences", async () => {
    signedInProvider();
    renderWithProviders(<AppRoutes />, { route: "/account" });
    expect(await screen.findByRole("link", { name: "Business details Profile, rate card and opening hours" })).toHaveAttribute("href", "/business/listing");
    expect(screen.queryByRole("link", { name: "Your business" })).not.toBeInTheDocument(); // the Dashboard tab
    expect(screen.queryByRole("switch", { name: "Reminder emails" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Personal details" })).not.toBeInTheDocument();
  });
});

describe("an account that is both Pet Parent and business", () => {
  it("can switch between the two from Account", async () => {
    signedInParent({}, { is_provider: true, business: "SP-1" });
    renderWithProviders(<AppRoutes />, { route: "/account" });
    expect(await screen.findByRole("link", { name: "Your business" })).toHaveAttribute("href", "/business");
    expect(screen.getByRole("link", { name: "Pet parent home" })).toHaveAttribute("href", "/home");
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
