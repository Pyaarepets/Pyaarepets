import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { TERMS_SECTIONS } from "@/features/legal/terms-content";
import { renderWithProviders } from "@/test/render";

const at = (route: string) => renderWithProviders(<AppRoutes />, { route });

describe("routes served by Frappe at pyaarepets.com", () => {
  it("home links to signup and login and lists services", () => {
    at("/");
    expect(screen.getByRole("link", { name: "Create free account" })).toHaveAttribute("href", "/signup");
    expect(screen.getByRole("link", { name: "I already have an account" })).toHaveAttribute("href", "/sign-in");
    expect(screen.getByRole("list", { name: "Services" }).children.length).toBeGreaterThanOrEqual(8);
    expect(document.title).toBe("PyaarePets");
  });

  it("terms page shows the founder-supplied Terms & Conditions in full", () => {
    at("/terms");
    expect(screen.getByRole("heading", { level: 1, name: "Terms & Conditions" })).toBeInTheDocument();
    expect(screen.getByText("Effective date: 29 November 2026")).toBeInTheDocument();
    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings).toHaveLength(TERMS_SECTIONS.length + 1);
    expect(headings[0]).toBe("1. About PyaarePets");
    expect(headings[8]).toBe("9. Veterinary and Medical Disclaimer");
    expect(headings.at(-1)).toBe("20. Contact Us");
    for (const s of TERMS_SECTIONS)
      for (const b of s.blocks)
        for (const text of "p" in b ? [b.p] : b.ul) expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "pyaarepetsweb@gmail.com" })).toHaveAttribute(
      "href",
      "mailto:pyaarepetsweb@gmail.com",
    );
    expect(screen.getByRole("link", { name: "+91 9327382503" })).toHaveAttribute("href", "tel:+919327382503");
    expect(screen.getByRole("link", { name: "20. Contact Us" })).toHaveAttribute("href", "#section-contact");
    expect(document.title).toBe("Terms & Conditions · PyaarePets");
  });

  it("privacy placeholder renders until the policy text is supplied", () => {
    at("/privacy");
    expect(screen.getByRole("heading", { name: "Privacy Policy" })).toBeInTheDocument();
  });

  it("unknown paths show a not-found page", () => {
    at("/does-not-exist");
    expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to the home page" })).toHaveAttribute("href", "/");
  });
});
