import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { hardNavigate } from "@/lib/navigation";
import { loggedInAs, mockFrappe } from "@/test/frappe-mock";
import { renderWithProviders } from "@/test/render";

const at = (route: string) => renderWithProviders(<AppRoutes />, { route });

describe("Sign-in and signup pages when already logged in", () => {
  it.each(["/sign-in", "/signup"])("%s sends a logged-in user to /my-profile without showing the form", async (route) => {
    mockFrappe({ ...loggedInAs() });
    at(route);
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/my-profile"));
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
  });

  it("keeps a safe `next`", async () => {
    mockFrappe({ ...loggedInAs() });
    at("/sign-in?next=%2Fmy-profile%3Ftab%3D1");
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/my-profile?tab=1"));
  });

  it("ignores an unsafe `next`", async () => {
    mockFrappe({ ...loggedInAs() });
    at("/signup?next=https%3A%2F%2Fevil.example");
    await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/my-profile"));
  });

  it.each(["/sign-in", "/signup"])("%s shows the form to a guest", async (route) => {
    mockFrappe({});
    at(route);
    expect(await screen.findByLabelText("Email")).toBeInTheDocument();
    expect(hardNavigate).not.toHaveBeenCalled();
  });
});
