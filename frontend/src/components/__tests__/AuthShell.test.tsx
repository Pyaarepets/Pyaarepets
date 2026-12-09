import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AuthShell } from "@/components/AuthShell";

describe("AuthShell", () => {
  it("shows the launch note in a light colour on the dark brand panel", () => {
    render(
      <MemoryRouter>
        <AuthShell title="Log in">form</AuthShell>
      </MemoryRouter>,
    );
    const note = screen.getByText("Launching first in Surat, Gujarat.");
    expect(note).toHaveClass("text-white/70");
    expect(note).not.toHaveClass("text-ink-muted");
  });
});
