import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { frappeError, loggedInAs, mockFrappe, ok } from "@/test/frappe-mock";
import { renderWithProviders } from "@/test/render";

const home = () => renderWithProviders(<AppRoutes />, { route: "/" });

describe("Home page", () => {
  it("guest: header has Log in and Sign up, no extra sign-up buttons, and lists services", async () => {
    mockFrappe({});
    home();
    expect(await screen.findByRole("link", { name: "Log in" })).toHaveAttribute("href", "/sign-in");
    expect(screen.getByRole("link", { name: "Sign up" })).toHaveAttribute("href", "/signup");
    expect(screen.queryByRole("link", { name: "My profile" })).not.toBeInTheDocument();
    expect(screen.queryByText("Create free account")).not.toBeInTheDocument();
    expect(screen.queryByText("I already have an account")).not.toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Services" }).children.length).toBeGreaterThanOrEqual(8);
    expect(document.title).toBe("PyaarePets");
  });

  it("logged in: header links to the app Home instead of Log in / Sign up", async () => {
    const api = mockFrappe({ ...loggedInAs() });
    home();
    expect(await screen.findByRole("link", { name: "Open PyaarePets" })).toHaveAttribute("href", "/home");
    expect(screen.queryByRole("link", { name: "Log in" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sign up" })).not.toBeInTheDocument();
    expect(api.callsTo("frappe.auth.get_logged_user")).toHaveLength(1);
  });

  it("expired session (cookie left over, server says Guest): shows Log in / Sign up", async () => {
    mockFrappe({ ...loggedInAs(), "frappe.auth.get_logged_user": () => frappeError(401, "Not permitted", "AuthenticationError") });
    home();
    expect(await screen.findByRole("link", { name: "Log in" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "My profile" })).not.toBeInTheDocument();
  });

  it("guest: shows business counts per category and asks to sign up on tap", async () => {
    mockFrappe({
      "pyaarepets.api.care.list_categories": () => ok([{ name: "Grooming" }, { name: "Training" }]),
      "pyaarepets.api.care.search_providers": () => ok({ providers: [{ name: "SP-1", categories: ["Grooming"] }], areas: [] }),
    });
    home();
    expect(await screen.findByRole("heading", { name: "1 verified business in Surat" })).toBeInTheDocument();
    expect(screen.queryByText("Training")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Grooming/ }));
    expect(screen.getByRole("dialog", { name: "Grooming: 1 business in Surat" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
