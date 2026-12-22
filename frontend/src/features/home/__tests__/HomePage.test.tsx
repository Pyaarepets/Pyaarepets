import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { frappeError, loggedInAs, mockFrappe, ok } from "@/test/frappe-mock";
import { renderWithProviders } from "@/test/render";

const home = () => renderWithProviders(<AppRoutes />, { route: "/" });

const COUNTS = "pyaarepets.api.care.count_providers";

describe("Home page", () => {
  it("guest: header has Log in and Sign up, no extra sign-up buttons, and lists services", async () => {
    mockFrappe({});
    home();
    expect(await screen.findByRole("link", { name: "Log in" })).toHaveAttribute("href", "/sign-in");
    expect(screen.getByRole("link", { name: "Sign up" })).toHaveAttribute("href", "/signup");
    expect(screen.queryByRole("link", { name: "My profile" })).not.toBeInTheDocument();
    expect(screen.queryByText("Create free account")).not.toBeInTheDocument();
    expect(screen.queryByText("I already have an account")).not.toBeInTheDocument();
    expect(screen.getByText("Now in Surat")).toBeInTheDocument();
    const services = screen.getByRole("list", { name: "Services" });
    expect([...services.children].map((li) => li.textContent)).toEqual(["Vet clinic", "Grooming", "Boarding & day-care", "Training", "Walking & sitting"]);
    expect(document.title).toBe("PyaarePets");
  });

  it("guest: shows how many businesses there are; a category asks to sign up or log in, then continues to it", async () => {
    const user = userEvent.setup();
    mockFrappe({ [COUNTS]: () => ok({ total: 6, categories: [{ name: "Grooming", count: 5 }, { name: "Boarding & day-care", count: 1 }] }) });
    home();
    expect(await screen.findByRole("heading", { name: "6 verified businesses in Surat" })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Services" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign up to see them" })).toHaveAttribute("href", "/signup?next=%2Fcare");
    await user.click(screen.getByRole("button", { name: /Boarding & day-care\s*1 business$/ }));
    const one = screen.getByRole("dialog", { name: "1 boarding & day-care business in Surat" });
    await user.click(within(one).getByRole("button", { name: "Not now" }));
    await user.click(screen.getByRole("button", { name: /Grooming\s*5 businesses/ }));
    const sheet = screen.getByRole("dialog", { name: "5 grooming businesses in Surat" });
    const next = encodeURIComponent("/care?category=Grooming");
    expect(within(sheet).getByRole("link", { name: "Sign up" })).toHaveAttribute("href", `/signup?next=${next}`);
    expect(within(sheet).getByRole("link", { name: "Log in" })).toHaveAttribute("href", `/sign-in?next=${next}`);
  });

  it("guest: with no businesses yet, lists the services and shows no count", async () => {
    mockFrappe({ [COUNTS]: () => ok({ total: 0, categories: [] }) });
    home();
    expect(await screen.findByRole("list", { name: "Services" })).toBeInTheDocument();
    expect(screen.queryByText(/verified/)).not.toBeInTheDocument();
  });

  it("logged in: header links to the app Home instead of Log in / Sign up", async () => {
    const api = mockFrappe({ ...loggedInAs() });
    home();
    expect(await screen.findByRole("link", { name: "Open PyaarePets" })).toHaveAttribute("href", "/home");
    expect(screen.queryByRole("link", { name: "Log in" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sign up" })).not.toBeInTheDocument();
    expect(api.callsTo(COUNTS)).toHaveLength(0);
    expect(api.callsTo("frappe.auth.get_logged_user")).toHaveLength(1);
  });

  it("expired session (cookie left over, server says Guest): shows Log in / Sign up", async () => {
    mockFrappe({ ...loggedInAs(), "frappe.auth.get_logged_user": () => frappeError(401, "Not permitted", "AuthenticationError") });
    home();
    expect(await screen.findByRole("link", { name: "Log in" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "My profile" })).not.toBeInTheDocument();
  });
});
