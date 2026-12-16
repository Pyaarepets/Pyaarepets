import { describe, expect, it } from "vitest";
import { presetRange, toCsv } from "@/features/business/report";

describe("report periods", () => {
  it("whole months and years, counted from today", () => {
    const today = new Date(2026, 0, 16);
    expect(presetRange("this_month", today)).toEqual({ from_date: "2026-01-01", to_date: "2026-01-31" });
    expect(presetRange("last_month", today)).toEqual({ from_date: "2025-12-01", to_date: "2025-12-31" });
    expect(presetRange("last_3_months", today)).toEqual({ from_date: "2025-11-01", to_date: "2026-01-31" });
    expect(presetRange("this_year", today)).toEqual({ from_date: "2026-01-01", to_date: "2026-12-31" });
  });
});

describe("CSV", () => {
  it("has the table's columns, quotes commas and quotes, and never a phone number", () => {
    const csv = toCsv([
      {
        name: "ENQ-1",
        pet_name: 'Milo "the brave"',
        parent_name: "Shah, Riya",
        species: "Dog",
        breed: null,
        service: "Full groom",
        status: "No Show",
        received: "2026-12-02 09:15:30",
        appointment_on: null,
      },
    ]);
    expect(csv.split("\n")).toEqual([
      "Received,Parent,Pet,Species,Breed,Service,Status,Appointment",
      '2026-12-02 09:15,"Shah, Riya","Milo ""the brave""",Dog,,Full groom,Didn\'t turn up,',
    ]);
    expect(csv).not.toMatch(/phone|\+91/i);
  });
});
