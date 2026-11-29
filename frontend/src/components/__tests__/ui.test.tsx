import { render as plainRender, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Alert, Button, TextField } from "@/components/ui";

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
