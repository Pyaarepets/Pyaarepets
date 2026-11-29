import { describe, expect, it } from "vitest";
import { parseFrappeError } from "@/lib/errors";
import {
  cleanFullName,
  formatMobileForDisplay,
  isValidEmail,
  isValidFullName,
  isValidOtp,
  isValidPincode,
  normalizeIndianMobile,
  safeRedirect,
} from "@/lib/validation";

describe("normalizeIndianMobile (mirrors backend)", () => {
  it.each([
    "9876543210",
    "98765 43210",
    "098765-43210",
    "+91 98765 43210",
    "919876543210",
    "00919876543210",
    " (987) 654-3210 ",
  ])("accepts %s", (raw) => {
    expect(normalizeIndianMobile(raw)).toBe("+919876543210");
  });

  it.each(["", "12345", "5876543210", "98765432101", "+1 9876543210", "98765abcde"])("rejects %s", (raw) => {
    expect(normalizeIndianMobile(raw)).toBeNull();
  });

  it("formats for display", () => {
    expect(formatMobileForDisplay("+919876543210")).toBe("+91 98765 43210");
  });
});

describe("field validators", () => {
  it("otp", () => {
    expect(isValidOtp("012345")).toBe(true);
    expect(isValidOtp("12345")).toBe(false);
    expect(isValidOtp("12a456")).toBe(false);
  });
  it("pincode", () => {
    expect(isValidPincode("395007")).toBe(true);
    expect(isValidPincode("095007")).toBe(false);
    expect(isValidPincode("39500")).toBe(false);
  });
  it("email", () => {
    expect(isValidEmail("a@b.co")).toBe(true);
    expect(isValidEmail("nope")).toBe(false);
  });
  it("full name", () => {
    expect(cleanFullName("  Asha   R  Patel ")).toBe("Asha R Patel");
    expect(isValidFullName("A")).toBe(false);
    expect(isValidFullName("Asha")).toBe(true);
    expect(isValidFullName("x".repeat(81))).toBe(false);
  });
});

describe("safeRedirect", () => {
  it("keeps same-site paths", () => {
    expect(safeRedirect("/my-profile?tab=1")).toBe("/my-profile?tab=1");
  });
  it.each([null, undefined, "", "https://evil.example", "//evil.example", "/\\evil", "profile"])(
    "rejects %s",
    (p) => {
      expect(safeRedirect(p)).toBe("/my-profile");
    },
  );
});

describe("parseFrappeError", () => {
  it("reads _server_messages", () => {
    const body = {
      exc_type: "ValidationError",
      _server_messages: JSON.stringify([JSON.stringify({ message: "Enter a valid <b>6-digit</b> pincode." })]),
    };
    const err = parseFrappeError(body, 417);
    expect(err.message).toBe("Enter a valid 6-digit pincode.");
    expect(err.type).toBe("ValidationError");
    expect(err.status).toBe(417);
  });
  it("falls back on garbage", () => {
    expect(parseFrappeError(null, 500).message).toMatch(/Something went wrong/);
    expect(parseFrappeError({ _server_messages: "not json" }, 429).message).toMatch(/Too many attempts/);
  });
  it("uses message for login errors", () => {
    expect(parseFrappeError({ message: "Invalid login credentials" }, 401).message).toBe("Invalid login credentials");
  });
});
