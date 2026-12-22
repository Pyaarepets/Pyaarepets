import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { frappeError, loggedInAs, mockFrappe } from "@/test/frappe-mock";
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
    expect(screen.getByText("Now in Surat")).toBeInTheDocument();
    const services = screen.getByRole("list", { name: "Services" });
    expect([...services.children].map((li) => li.textContent)).toEqual(["Vet clinic", "Grooming", "Boarding & day-care", "Training", "Walking & sitting"]);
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
});
