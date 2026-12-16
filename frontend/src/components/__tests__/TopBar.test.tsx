import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Route, Routes } from "react-router-dom";
import { TopBar } from "@/components/AppShell";
import { renderWithProviders } from "@/test/render";

const pages = (
  <Routes>
    <Route path="/notifications" element={<h1>Notifications</h1>} />
    <Route path="/business" element={<h1>Business</h1>} />
    <Route path="/business/enquiries" element={<TopBar title="Enquiries" back="/business" />} />
  </Routes>
);

describe("TopBar Back", () => {
  it("returns to the page the user came from, like the browser's Back button", async () => {
    const user = userEvent.setup();
    renderWithProviders(pages, { route: "/business/enquiries", from: ["/notifications"] });
    await user.click(screen.getByRole("link", { name: "Back" }));
    expect(screen.getByRole("heading", { name: "Notifications" })).toBeInTheDocument();
  });

  it("goes to the parent page when the page was opened directly", async () => {
    const user = userEvent.setup();
    renderWithProviders(pages, { route: "/business/enquiries" });
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/business");
    await user.click(screen.getByRole("link", { name: "Back" }));
    expect(screen.getByRole("heading", { name: "Business" })).toBeInTheDocument();
  });
});
