import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AppRoutes } from "@/App";
import { TERMS_SECTIONS } from "@/features/legal/terms-content";
import { renderWithProviders } from "@/test/render";

const at = (route: string) => renderWithProviders(<AppRoutes />, { route });

describe("routes served by Frappe at pyaarepets.com", () => {
  it("terms page shows the founder-supplied Terms & Conditions in full", async () => {
    at("/terms");
    expect(await screen.findByRole("heading", { level: 1, name: "Terms & Conditions" })).toBeInTheDocument();
    expect(screen.getByText("Effective date: 14 December 2026")).toBeInTheDocument();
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

  it("terms page has contents, a section dropdown for phones, reading time and print", async () => {
    const user = userEvent.setup();
    at("/terms");
    expect(await screen.findByText(/^20 sections · about \d+ min read$/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "1. About PyaarePets" })).toHaveAttribute("href", "#section-1");
    expect(screen.getByRole("navigation", { name: "Legal" })).toHaveTextContent("TermsPrivacyHelp");
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    await user.selectOptions(screen.getByLabelText("Jump to section"), "section-9");
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined);
    await user.click(screen.getByRole("button", { name: "Print or save as PDF" }));
    expect(print).toHaveBeenCalledTimes(1);
  });

  it("terms Back to top uses theme colours, so it reads in dark mode too", async () => {
    at("/terms");
    await screen.findByRole("heading", { level: 1, name: "Terms & Conditions" });
    Object.defineProperty(window, "scrollY", { value: 900, configurable: true });
    window.dispatchEvent(new Event("scroll"));
    const top = await screen.findByRole("button", { name: "Back to top" });
    expect(top).toHaveClass("bg-ink", "text-page");
    expect(top).not.toHaveClass("text-white");
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
  });

  it("privacy placeholder renders until the policy text is supplied", async () => {
    at("/privacy");
    expect(await screen.findByRole("heading", { name: "Privacy Policy" })).toBeInTheDocument();
  });

  it("unknown paths show a not-found page", () => {
    at("/does-not-exist");
    expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to the home page" })).toHaveAttribute("href", "/");
  });
});
