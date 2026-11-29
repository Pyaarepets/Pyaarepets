import { describe, expect, it } from "vitest";
import { clearSignupTicket, loadSignupTicket, saveSignupTicket } from "@/features/auth/signup-ticket";

describe("signup ticket storage", () => {
  it("round-trips and clears", () => {
    saveSignupTicket("tok", "a@b.co", 600);
    expect(loadSignupTicket()).toMatchObject({ token: "tok", email: "a@b.co" });
    clearSignupTicket();
    expect(loadSignupTicket()).toBeNull();
  });
  it("expires", () => {
    saveSignupTicket("tok", "a@b.co", -1);
    expect(loadSignupTicket()).toBeNull();
  });
  it("ignores corrupt data", () => {
    sessionStorage.setItem("pp_signup_ticket", "{not json");
    expect(loadSignupTicket()).toBeNull();
  });
});
