import { describe, expect, it } from "vitest";
import { parseFrappeError } from "@/lib/errors";
import {
  chatTime,
  dayLabel,
  daysUntil,
  dueLabel,
  addMonths,
  formatAge,
  formatMonth,
  timeAgo,
  formatClock,
  formatDate,
  formatPrice,
  formatTime,
  todayISO,
} from "@/lib/format";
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
      expect(safeRedirect(p)).toBe("/home");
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
  it("shows the thrown message, not Frappe's stray permission notes", () => {
    const body = {
      exc_type: "ValidationError",
      _server_messages: JSON.stringify([
        JSON.stringify({ message: "User <b>Guest</b> does not have doctype access via role permission for document <b>Email Template</b>" }),
        JSON.stringify({ message: "We can't send email right now.", raise_exception: 1 }),
      ]),
    };
    expect(parseFrappeError(body, 417).message).toBe("We can't send email right now.");
  });
  it("replaces Frappe's internal permission text and server faults with a general message", () => {
    const perm = {
      exc_type: "PermissionError",
      _server_messages: JSON.stringify([JSON.stringify({ message: "User <b>a@b.com</b> does not have doctype access via role permission for document <b>DocType</b>" })]),
    };
    expect(parseFrappeError(perm, 403).message).toMatch(/^You don't have access to this/);
    expect(parseFrappeError(perm, 403).message).not.toMatch(/DocType|a@b\.com/);
    const sql = { exc_type: "OperationalError", exception: "MySQLdb.OperationalError: (1305, 'SAVEPOINT ...')" };
    expect(parseFrappeError(sql, 500).message).toBe("Something went wrong on our side. Please try again in a moment.");
  });
  it("uses message for login errors", () => {
    expect(parseFrappeError({ message: "Invalid login credentials" }, 401).message).toBe("Invalid login credentials");
  });
  it("replaces Frappe's record-not-found text, which names internal IDs", () => {
    const msg = (m: string) => JSON.stringify([JSON.stringify({ message: m, raise_exception: 1 })]);
    const frappe = { exc_type: "DoesNotExistError", _server_messages: msg("Pet PET-2026-00001 not found") };
    expect(parseFrappeError(frappe, 404).message).toBe("We couldn't find this. It may have been deleted, or the link is wrong.");
    const ours = { exc_type: "DoesNotExistError", _server_messages: msg("This business isn't available on PyaarePets.") };
    expect(parseFrappeError(ours, 404).message).toBe("This business isn't available on PyaarePets.");
  });

  it("explains a damaged PDF upload instead of blaming the server", () => {
    const body = { exc_type: "PdfReadError", exception: "pypdf.errors.PdfReadError: EOF marker not found" };
    expect(parseFrappeError(body, 500).message).toBe("This PDF can't be opened. It may be damaged. Please upload a different file.");
  });

  it("replaces Frappe's rate-limit text with a plain one", () => {
    const body = { exc_type: "TooManyRequestsError", _server_messages: JSON.stringify([JSON.stringify({ message: "You hit the rate limit because of too many requests. Please try after sometime." })]) };
    expect(parseFrappeError(body, 429).message).toBe("Too many attempts. Please wait a few minutes and try again.");
  });
});

describe("formatMobileForDisplay", () => {
  it("groups Indian mobiles and leaves other numbers as entered", () => {
    expect(formatMobileForDisplay("+919825000000")).toBe("+91 98250 00000");
    expect(formatMobileForDisplay("0261 2345678")).toBe("0261 2345678");
  });
});

describe("format helpers", () => {
  const today = new Date(2026, 11, 1); // 1 Dec 2026

  it("dates and due labels", () => {
    expect(formatDate("2026-12-07")).toBe("7 Dec 2026");
    expect(formatDate(null)).toBe("");
    expect(daysUntil("2026-12-07", today)).toBe(6);
    expect(dueLabel("2026-12-01", today)).toBe("due today");
    expect(dueLabel("2026-12-02", today)).toBe("due tomorrow");
    expect(dueLabel("2026-11-29", today)).toBe("overdue by 2 days");
    expect(dueLabel("2026-12-07", today)).toBe("in 6 days");
  });

  it("ages, prices and times", () => {
    expect(formatAge("2023-06-01", today)).toBe("3 yrs 6 months");
    expect(formatAge("2023-12-01", today)).toBe("3 yrs");
    expect(formatAge("2025-12-01", today)).toBe("1 yr");
    expect(formatAge("2025-11-01", today)).toBe("1 yr 1 month");
    expect(formatAge("2026-09-15", today)).toBe("2 months");
    expect(formatAge("2026-11-17", today)).toBe("2 weeks");
    expect(formatPrice(450, 900)).toBe("₹450–₹900");
    expect(formatPrice(1500)).toBe("₹1,500");
    expect(formatPrice(null)).toBe("");
    expect(formatTime("10:00:00")).toBe("10 am");
    expect(formatTime("20:30:00")).toBe("8:30 pm");
    expect(todayISO(today)).toBe("2026-12-01");
  });
});

describe("chat times", () => {
  const now = new Date(2026, 11, 13, 15, 0);
  it("labels days and times", () => {
    expect(formatClock("2026-12-13 09:05:00.123456")).toBe("9:05 am");
    expect(dayLabel("2026-12-13 09:05:00", now)).toBe("Today");
    expect(dayLabel("2026-12-12 23:59:00", now)).toBe("Yesterday");
    expect(dayLabel("2026-12-01 10:00:00", now)).toBe("1 Dec 2026");
    expect(chatTime("2026-12-13 20:30:00", now)).toBe("8:30 pm");
    expect(chatTime("2026-12-12 20:30:00", now)).toBe("Yesterday");
    expect(chatTime(null, now)).toBe("");
  });
});

describe("report date helpers", () => {
  it("timeAgo", () => {
    const now = new Date(2026, 11, 16, 12, 0);
    expect(timeAgo("2026-12-16 11:59:40", now)).toBe("just now");
    expect(timeAgo("2026-12-16 11:15:00", now)).toBe("45 min ago");
    expect(timeAgo("2026-12-16 07:00:00", now)).toBe("5 h ago");
    expect(timeAgo("2026-12-15 11:00:00", now)).toBe("1 day ago");
    expect(timeAgo("2026-12-10 12:00:00", now)).toBe("6 days ago");
  });

  it("addMonths and formatMonth", () => {
    expect(addMonths("2026-01-31", -1)).toBe("2025-12-01");
    expect(addMonths("2026-12-16", 1)).toBe("2027-01-01");
    expect(formatMonth("2026-12")).toBe("December");
    expect(formatMonth("2026-12-16", true)).toBe("Dec 2026");
  });
});
