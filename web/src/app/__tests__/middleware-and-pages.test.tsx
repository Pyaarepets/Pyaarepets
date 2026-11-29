import { render, screen } from "@testing-library/react";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import Home from "@/app/page";
import PrivacyPage from "@/app/privacy/page";
import TermsPage from "@/app/terms/page";
import { TERMS_SECTIONS } from "@/content/terms";
import { config, middleware } from "@/middleware";

const req = (path: string, cookie?: string) =>
  new NextRequest(`http://localhost${path}`, cookie ? { headers: { cookie } } : undefined);

describe("middleware (protected pages)", () => {
  it("redirects guests from /profile to /login with next", () => {
    const res = middleware(req("/profile?tab=1"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost/login?next=%2Fprofile%3Ftab%3D1");
  });

  it("treats Frappe's Guest sid as logged out", () => {
    expect(middleware(req("/profile", "sid=Guest")).headers.get("location")).toContain("/login");
  });

  it("lets a session through (Frappe still authorises every API call)", () => {
    const res = middleware(req("/profile", "sid=abc123"));
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("does not touch public pages", () => {
    expect(middleware(req("/login")).headers.get("location")).toBeNull();
    expect(config.matcher).toEqual(["/profile/:path*"]);
  });
});

describe("static pages", () => {
  it("home links to signup and login and lists services", () => {
    render(<Home />);
    expect(screen.getByRole("link", { name: "Create free account" })).toHaveAttribute("href", "/signup");
    expect(screen.getByRole("link", { name: "I already have an account" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("list", { name: "Services" }).children.length).toBeGreaterThanOrEqual(8);
  });

  it("terms page shows the founder-supplied Terms & Conditions in full", () => {
    render(<TermsPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Terms & Conditions" })).toBeInTheDocument();
    expect(screen.getByText("Effective date: 29 November 2026")).toBeInTheDocument();
    // 19 numbered sections + "20. Contact Us"
    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings).toHaveLength(TERMS_SECTIONS.length + 1);
    expect(headings[0]).toBe("1. About PyaarePets");
    expect(headings[8]).toBe("9. Veterinary and Medical Disclaimer");
    expect(headings.at(-1)).toBe("20. Contact Us");
    // every bullet and paragraph is rendered
    for (const s of TERMS_SECTIONS)
      for (const b of s.blocks)
        for (const text of "p" in b ? [b.p] : b.ul) expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "pyaarepetsweb@gmail.com" })).toHaveAttribute(
      "href",
      "mailto:pyaarepetsweb@gmail.com",
    );
    expect(screen.getByRole("link", { name: "+91 9327382503" })).toHaveAttribute("href", "tel:+919327382503");
    // table of contents links to each section
    expect(screen.getByRole("link", { name: "20. Contact Us" })).toHaveAttribute("href", "#section-contact");
  });

  it("privacy placeholder renders until the policy text is supplied", () => {
    render(<PrivacyPage />);
    expect(screen.getByRole("heading", { name: "Privacy Policy" })).toBeInTheDocument();
  });
});
