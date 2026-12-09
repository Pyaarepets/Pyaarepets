import { render as plainRender, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Sheet } from "@/components/Sheet";
import { Alert, Button, Tabs, TextField } from "@/components/ui";

describe("ui primitives", () => {
  it("TextField links label, error and aria-invalid", () => {
    plainRender(<TextField label="City" error="Required" />);
    const input = screen.getByLabelText("City");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Required");
  });

  it("TextField shows hint when there is no error", () => {
    plainRender(<TextField label="City" hint="Where you live" />);
    expect(screen.getByLabelText("City")).toHaveAccessibleDescription("Where you live");
  });

  it("Button is disabled and busy while loading", () => {
    plainRender(<Button loading>Save</Button>);
    const btn = screen.getByRole("button", { name: "Save" });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
  });

  it("Alert uses role=alert for errors and role=status otherwise", () => {
    plainRender(
      <>
        <Alert>Bad</Alert>
        <Alert tone="success">Good</Alert>
      </>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Bad");
    expect(screen.getByRole("status")).toHaveTextContent("Good");
  });
});

describe("forms, tabs and sheets", () => {
  it("marks required fields with a red asterisk that isn't part of the label", () => {
    plainRender(<TextField label="Pet name" required />);
    const input = screen.getByLabelText("Pet name");
    expect(input).toBeRequired();
    expect(screen.getByText("*")).toHaveAttribute("aria-hidden", "true");
  });

  it("splits tabs across the full width", () => {
    plainRender(<Tabs label="View" value="a" onChange={() => undefined} tabs={[{ value: "a", label: "A" }, { value: "b", label: "B" }]} />);
    for (const tab of screen.getAllByRole("tab")) expect(tab).toHaveClass("flex-1");
  });

  it("closes the sheet with Escape", async () => {
    const onClose = vi.fn();
    plainRender(
      <Sheet open onClose={onClose} title="Log out?">
        Body
      </Sheet>,
    );
    expect(screen.getByRole("dialog", { name: "Log out?" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });
});
