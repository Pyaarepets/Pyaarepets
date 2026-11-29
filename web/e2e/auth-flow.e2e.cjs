/* End-to-end test of signup / login / profile against a REAL local Frappe dev server.
 *
 * Prerequisites (local development only, never staging/production):
 *   - Frappe dev site with the pyaarepets app and developer_mode = 1 (OTP is logged, not sent)
 *   - Next.js running with FRAPPE_URL pointing at it
 *   - Playwright with Chromium available (`require("playwright")`)
 *
 * Env:
 *   E2E_BASE_URL     default http://127.0.0.1:3000
 *   E2E_OTP_LOG      path to the Frappe server console log (OTP is read from the DEV ONLY line), or
 *   E2E_FIXED_OTP    if the site sets pyaarepets_dev_fixed_otp
 *   E2E_SCREENSHOTS  optional directory for screenshots
 *
 * Run: npm run test:e2e
 */
const fs = require("node:fs");
const path = require("node:path");
const { chromium, devices } = require("playwright");

const BASE = process.env.E2E_BASE_URL || "http://127.0.0.1:3000";
const SHOTS = process.env.E2E_SCREENSHOTS;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let step = 0;
const results = [];
async function check(name, fn) {
  step += 1;
  try {
    await fn();
    results.push(["PASS", name]);
    console.log(`  ✓ ${step}. ${name}`);
  } catch (e) {
    results.push(["FAIL", name]);
    console.log(`  ✗ ${step}. ${name}\n      ${String(e.message).split("\n")[0]}`);
    throw e;
  }
}

async function readOtp(mobile, notBefore) {
  if (process.env.E2E_FIXED_OTP) return process.env.E2E_FIXED_OTP;
  const log = process.env.E2E_OTP_LOG;
  if (!log) throw new Error("Set E2E_OTP_LOG or E2E_FIXED_OTP");
  const last4 = mobile.slice(-4);
  const re = new RegExp(`OTP for \\+91\\*+${last4} is (\\d{6})`, "g");
  for (let i = 0; i < 50; i++) {
    const text = fs.readFileSync(log, "utf8").slice(notBefore);
    const matches = [...text.matchAll(re)];
    if (matches.length) return matches[matches.length - 1][1];
    await sleep(200);
  }
  throw new Error("OTP not found in log");
}

const logSize = () => (process.env.E2E_OTP_LOG ? fs.statSync(process.env.E2E_OTP_LOG).size : 0);

async function shot(page, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
}

async function otpLogin(page, mobile, submitLabel) {
  await page.getByLabel("Mobile number").fill(mobile);
  const before = logSize();
  await page.getByRole("button", { name: "Get OTP" }).click();
  await page.getByLabel("6-digit code").waitFor();
  const otp = await readOtp(mobile, before);
  await page.getByLabel("6-digit code").fill(otp);
  await page.getByRole("button", { name: submitLabel }).click();
}

(async () => {
  const mobile = "9" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
  const email = `e2e.${Date.now()}@example.com`;
  const password = "Pyaare-E2E-Pass-2026";
  console.log(`E2E against ${BASE} with mobile +91${mobile}`);

  const browser = await chromium.launch();
  const context = await browser.newContext({ ...devices["iPhone 13"] });
  const page = await context.newPage();

  try {
    await check("protected /profile redirects guests to /login", async () => {
      await page.goto(`${BASE}/profile`);
      await page.waitForURL(/\/login\?next=%2Fprofile/);
      await shot(page, "01-login-mobile");
    });

    await check("invalid mobile number shows an error", async () => {
      await page.getByLabel("Mobile number").fill("12345");
      await page.getByRole("button", { name: "Get OTP" }).click();
      await page.getByText("Enter a valid 10-digit Indian mobile number.").waitFor();
    });

    await check("wrong OTP is rejected by the server", async () => {
      await page.getByLabel("Mobile number").fill(mobile);
      await page.getByRole("button", { name: "Get OTP" }).click();
      await page.getByLabel("6-digit code").fill("000000");
      await page.getByRole("button", { name: "Verify & log in" }).click();
      await page.getByText("Incorrect or expired OTP").waitFor();
      await shot(page, "02-otp-step");
    });

    await check("new number + correct OTP on /login -> continues to signup details", async () => {
      const otp = await readOtp(mobile, 0);
      await page.getByLabel("6-digit code").fill(otp);
      await page.getByRole("button", { name: "Verify & log in" }).click();
      await page.waitForURL(/\/signup/);
      await page.getByText(`+91 ${mobile.slice(0, 5)} ${mobile.slice(5)} verified`).waitFor();
    });

    await check("signup form validates, then creates a Service Provider account", async () => {
      await page.getByRole("button", { name: "Create account" }).click();
      await page.getByText("Enter your full name").waitFor();
      await page.getByText("Please accept to continue.").waitFor();
      await page.getByText("Service Provider", { exact: true }).click();
      await page.getByLabel("Full name").fill("Ravi  Shah");
      await page.locator('input[name="accept_terms"]').check();
      await shot(page, "03-signup-details");
      await page.getByRole("button", { name: "Create account" }).click();
      await page.waitForURL(/\/profile$/);
      await page.getByRole("heading", { name: "Ravi Shah" }).waitFor();
      await page.getByText("Service Provider", { exact: true }).waitFor();
      await page.getByText("· Verified").waitFor();
    });

    await check("profile: invalid pincode blocked, valid details saved", async () => {
      await page.getByLabel("Pincode").fill("12345");
      await page.getByRole("button", { name: "Save changes" }).click();
      await page.getByText("Enter a valid 6-digit pincode.").waitFor();
      await page.getByLabel("Pincode").fill("395007");
      await page.getByLabel("Address").fill("Adajan");
      await page.getByLabel("Preferred language").selectOption("Gujarati");
      await page.getByRole("button", { name: "Save changes" }).click();
      await page.getByText("Profile saved.").waitFor();
      await page.reload();
      if ((await page.getByLabel("Pincode").inputValue()) !== "395007") throw new Error("pincode not persisted");
      if ((await page.getByLabel("Preferred language").inputValue()) !== "Gujarati")
        throw new Error("language not persisted");
    });

    await check("adding email renames the login and keeps the session alive", async () => {
      await page.getByLabel("Email", { exact: true }).fill(email);
      await page.getByRole("button", { name: "Save changes" }).click();
      await page.getByText("Profile saved.", { exact: true }).waitFor({ timeout: 30000 });
      await page.reload();
      await page.getByRole("heading", { name: "Ravi Shah" }).waitFor();
      if ((await page.getByLabel("Email", { exact: true }).inputValue()) !== email) throw new Error("email not persisted");
    });

    await check("set password enables email & password login", async () => {
      await page.getByLabel("New password", { exact: true }).fill(password);
      await page.getByLabel("Confirm new password").fill(password);
      await page.getByRole("button", { name: "Set password" }).click();
      await page.getByText("Password set.").waitFor();
      await shot(page, "04-profile");
    });

    await check("log out ends the session", async () => {
      await page.getByRole("button", { name: "Log out" }).click();
      await page.waitForURL(/\/login/);
      await page.goto(`${BASE}/profile`);
      await page.waitForURL(/\/login/);
    });

    await check("wrong password rejected; correct email+password logs in (Frappe built-in)", async () => {
      await page.getByRole("tab", { name: "Email & password" }).click();
      await page.getByLabel("Email", { exact: true }).fill(email);
      await page.getByLabel("Password", { exact: true }).fill("wrong-password-123");
      await page.getByRole("button", { name: "Log in" }).click();
      await page.getByText("Incorrect email or password.").waitFor();
      await page.getByLabel("Password", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Log in" }).click();
      await page.waitForURL(/\/profile$/);
      await page.getByRole("heading", { name: "Ravi Shah" }).waitFor();
    });

    await check("existing account logs in with mobile OTP", async () => {
      await page.getByRole("button", { name: "Log out" }).click();
      await page.waitForURL(/\/login/);
      await sleep(31000); // server-side resend cooldown is 30s per number
      await otpLogin(page, mobile, "Verify & log in");
      await page.waitForURL(/\/profile$/);
      await page.getByRole("heading", { name: "Ravi Shah" }).waitFor();
    });

    await check("guest API call to profile is refused by Frappe", async () => {
      const res = await (await browser.newContext()).request.get(
        `${BASE}/api/method/pyaarepets.api.profile.get_my_profile`,
      );
      if (res.status() !== 403) throw new Error(`expected 403, got ${res.status()}`);
    });

    // desktop screenshots for review
    if (SHOTS) {
      const desk = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
      const p = await desk.newPage();
      await p.goto(`${BASE}/login`);
      await p.getByLabel("Mobile number").waitFor();
      await shot(p, "05-login-desktop");
      await p.goto(`${BASE}/`);
      await shot(p, "06-home-desktop");
      await desk.close();
    }
  } catch {
    process.exitCode = 1;
  } finally {
    await browser.close();
    const failed = results.filter(([s]) => s === "FAIL").length;
    console.log(`\n${results.length - failed} passed, ${failed} failed`);
  }
})();
