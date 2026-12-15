import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { renderWithProviders } from "@/test/render";
import { data, mockFrappe, ok, signedInParent } from "@/test/frappe-mock";
import { PET } from "@/test/fixtures";

const M = "pyaarepets.api.passport.";
const LINK = {
  name: "PSH-1",
  url: "https://pyaarepets.com/passport/abc",
  qr_svg: "<svg xmlns='http://www.w3.org/2000/svg'></svg>",
  expires_on: "2026-12-09 10:00:00",
  view_count: 4,
  last_viewed_on: null,
  created_on: "2026-12-02 10:00:00",
  share_photo: true,
  share_age: true,
  share_vaccinations: true,
  share_deworming: false,
  share_allergies: false,
  share_microchip: false,
  share_phone: false,
};

describe("Passport sharing", () => {
  it("with no link, the passport page offers the choices and creates a link with exactly those fields and expiry", async () => {
    const user = userEvent.setup();
    let live: typeof LINK | null = null;
    const api = signedInParent({
      [`GET Pet/${PET.name}`]: () => data(PET),
      [`${M}create_passport_link`]: () => {
        live = LINK;
        return ok(LINK);
      },
      [`${M}get_passport`]: () => ok(live),
    });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}/passport` });
    expect(await screen.findByRole("heading", { level: 1, name: "Passport" })).toBeInTheDocument();
    expect(await screen.findByText(/choose what they see, then create a link and QR code/)).toBeInTheDocument();
    const phone = await screen.findByRole("switch", { name: "Your phone number" });
    expect(phone).toHaveAttribute("aria-checked", "false"); // hidden by default
    await user.click(screen.getByRole("switch", { name: "Allergies & conditions" }));
    await user.click(screen.getByRole("radio", { name: "Never" }));
    expect(screen.getByText("Links without expiry stay active until you turn them off.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Create share link" }));
    await waitFor(() => expect(api.callsTo(`${M}create_passport_link`)).toHaveLength(1));
    expect(api.callsTo(`${M}create_passport_link`)[0].data).toEqual({
      pet: PET.name,
      expiry: "never",
      share_photo: true,
      share_age: true,
      share_vaccinations: true,
      share_deworming: false,
      share_allergies: true,
      share_microchip: false,
      share_phone: false,
    });
    expect(await screen.findByRole("img", { name: /QR code/ })).toBeInTheDocument();
  });

  it("with a live link, 'Change what's shared' opens the choices and Cancel goes back to the QR code", async () => {
    const user = userEvent.setup();
    signedInParent({ [`GET Pet/${PET.name}`]: () => data(PET), [`${M}get_passport`]: () => ok(LINK) });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}/passport` });
    await user.click(await screen.findByRole("button", { name: "Change what's shared" }));
    expect(screen.getByRole("switch", { name: "Photo" })).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /QR code/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("img", { name: /QR code/ })).toBeInTheDocument();
  });
});

describe("Digital passport", () => {
  it("shows the QR, views and expiry, and turns the link off after confirmation", async () => {
    const user = userEvent.setup();
    let live: typeof LINK | null = LINK;
    const api = signedInParent({
      [`GET Pet/${PET.name}`]: () => data(PET),
      [`${M}get_passport`]: () => ok(live),
      [`${M}revoke_passport_link`]: () => {
        live = null;
        return ok({ ok: true });
      },
    });
    renderWithProviders(<AppRoutes />, { route: `/pets/${PET.name}/passport` });
    expect(await screen.findByRole("img", { name: "QR code for Milo's passport" })).toBeInTheDocument();
    expect(screen.getByText("9 Dec 2026")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Turn off link" }));
    expect(api.callsTo(`${M}revoke_passport_link`)).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Yes, turn off link" }));
    expect(await screen.findByText(/Link turned off/)).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Create share link" })).toBeInTheDocument();
  });
});

describe("Public passport", () => {
  it("shows only the shared fields, read-only and not indexed", async () => {
    mockFrappe({
      [`${M}get_public_passport`]: () =>
        ok({
          available: true,
          pet_name: "Milo",
          species: "Dog",
          breed: "Golden Retriever",
          sex: "Male",
          expires_on: "2026-12-09 10:00:00",
          photo: null,
          age_days: 1100,
          records: [{ record_type: "Vaccination", title: "Rabies", record_date: "2025-12-07", next_due_date: "2026-12-07" }],
        }),
    });
    renderWithProviders(<AppRoutes />, { route: "/passport/abc" });
    expect(await screen.findByRole("heading", { name: "Milo" })).toBeInTheDocument();
    expect(screen.getByText("Golden Retriever · Male · 3 years")).toBeInTheDocument();
    expect(screen.getByText(/Rabies · 7 Dec 2025 · next due 7 Dec 2026/)).toBeInTheDocument();
    expect(screen.queryByText("Owner phone")).not.toBeInTheDocument();
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  });

  it("shows the same neutral page for revoked, expired or unknown links", async () => {
    mockFrappe({ [`${M}get_public_passport`]: () => ok({ available: false }) });
    renderWithProviders(<AppRoutes />, { route: "/passport/old" });
    expect(await screen.findByRole("heading", { name: "This passport link isn't available" })).toBeInTheDocument();
  });
});
