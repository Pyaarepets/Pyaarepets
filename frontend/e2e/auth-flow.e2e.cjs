/* End-to-end test of Pet Parent signup / login / profile / forgot password against a REAL local Frappe dev server.
 *
 * Prerequisites (local development only, never staging/production):
 *   - Frappe 16 dev site with erpnext + pyaarepets and developer_mode = 1
 *     (OTP emails are also printed to the server console as "[PyaarePets DEV ONLY] ...")
 *   - the React app built (`yarn build` in frontend/) and served by that Frappe site
 *   - Playwright with Chromium available (`require("playwright")`)
 *
 * Env:
 *   E2E_BASE_URL     default http://127.0.0.1:8000 (the Frappe site)
 *   E2E_OTP_LOG      path to the Frappe server console log (OTP is read from the DEV ONLY line), or
 *   E2E_FIXED_OTP    if the site sets pyaarepets_dev_fixed_otp
 *   E2E_SCREENSHOTS  optional directory for screenshots
 *   E2E_ADMIN_PASSWORD optional: also checks Administrator login via Frappe's /login into Desk
 * The account-deletion step needs a default outgoing Email Account on the site (Frappe emails the
 * confirmation link; a local SMTP sink is enough).
 *   E2E_CHAT_PROVIDER, E2E_CHAT_BUSINESS, E2E_CHAT_PASSWORD optional: an approved Service Provider, its
 *                    business user and password; also checks live chat (needs Frappe's socket.io running)
 *
 * Run: npm run test:e2e
 */
const fs = require("node:fs");
const path = require("node:path");
const { chromium, devices } = require("playwright");

const BASE = process.env.E2E_BASE_URL || "http://127.0.0.1:8000"; // Frappe serves the React app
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

/** Same masking as pyaarepets/utils/masking.py */
function maskEmail(email) {
  const [local, domain] = email.split("@");
  if (local.length <= 4) return local[0] + "*".repeat(Math.max(local.length - 1, 1)) + "@" + domain;
  return local.slice(0, 2) + "*".repeat(local.length - 4) + local.slice(-2) + "@" + domain;
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const logSize = () => (process.env.E2E_OTP_LOG ? fs.statSync(process.env.E2E_OTP_LOG).size : 0);

async function readOtp(email, notBefore) {
  if (process.env.E2E_FIXED_OTP) return process.env.E2E_FIXED_OTP;
  const log = process.env.E2E_OTP_LOG;
  if (!log) throw new Error("Set E2E_OTP_LOG or E2E_FIXED_OTP");
  const re = new RegExp(`OTP for ${escapeRe(maskEmail(email))} is (\\d{6})`, "g");
  for (let i = 0; i < 50; i++) {
    const matches = [...fs.readFileSync(log, "utf8").slice(notBefore).matchAll(re)];
    if (matches.length) return matches[matches.length - 1][1];
    await sleep(200);
  }
  throw new Error("OTP not found in log");
}

async function shot(page, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
}

(async () => {
  const stamp = Date.now();
  const email = `e2e.${stamp}@example.com`;
  const password = "Pyaare-E2E-Pass-2026";
  const reset = "Pyaare-E2E-Reset-2026";
  console.log(`E2E against ${BASE} with ${email}`);

  const browser = await chromium.launch();
  const context = await browser.newContext({ ...devices["iPhone 13"] });
  const page = await context.newPage();

  try {
    await check("visitor: only how many businesses there are; seeing them asks to sign up or log in", async () => {
      await page.goto(BASE);
      const api = (method) => page.request.get(`${BASE}/api/method/pyaarepets.api.care.${method}`);
      for (const method of ["list_categories", "search_providers", "get_provider?name=SP-2026-00001"]) {
        if ((await api(method)).status() !== 403) throw new Error(`${method} answers visitors`);
      }
      const { total, categories } = (await (await api("count_providers")).json()).message;
      if (!total) return void (await page.getByRole("list", { name: "Services" }).waitFor());
      await page.getByRole("heading", { name: `${total} verified business` }).waitFor();
      await page.getByRole("button", { name: categories[0].name }).click();
      await page.getByRole("dialog").getByRole("link", { name: "Log in" }).click();
      await page.waitForURL((url) => url.searchParams.get("next") === `/care?category=${encodeURIComponent(categories[0].name)}`);
    });

    await check("protected /my-profile redirects guests to /sign-in", async () => {
      await page.goto(`${BASE}/my-profile`);
      await page.waitForURL(/\/sign-in\?next=(%2F|\/)my-profile/);
      await page.getByRole("heading", { name: "Welcome back" }).waitFor();
      await shot(page, "01-login");
    });

    await check("one login for every account: Google (if set up) or email + password; no email-code or mobile options", async () => {
      await page.getByLabel("Email", { exact: true }).waitFor();
      await page.getByLabel("Password", { exact: true }).waitFor();
      await page.getByRole("link", { name: "Forgot password?" }).waitFor();
      if (await page.getByRole("tab").count()) throw new Error("login tabs still shown");
      if (await page.getByText(/coming soon|email code|mobile/i).count()) throw new Error("removed options shown");
      await page.getByRole("link", { name: "Create an account" }).click();
      await page.waitForURL(/\/signup/);
      // React Router updates the URL before the new page renders: wait for the page itself.
      await page.getByRole("heading", { name: "Create your account" }).waitFor();
    });

    let before = 0;
    let signupCodeSentAt = 0;
    await check("signup: email code is sent; wrong code rejected", async () => {
      await page.getByLabel("Email", { exact: true }).fill(email);
      before = logSize();
      signupCodeSentAt = Date.now();
      await page.getByRole("button", { name: "Continue" }).click();
      await page.getByRole("heading", { name: "Check your email" }).waitFor();
      await page.getByText("Resend code in 5:00").or(page.getByText("Resend code in 4:5")).first().waitFor();
      await page.getByLabel("Code", { exact: true }).fill("000000");
      await page.getByRole("button", { name: "Verify" }).click();
      await page.getByText("Incorrect or expired code").waitFor();
      await shot(page, "02-signup-code");
    });

    await check("signup: correct code verifies the email and opens the details form", async () => {
      await page.getByLabel("Code", { exact: true }).fill(await readOtp(email, before));
      await page.getByRole("button", { name: "Verify" }).click();
      await page.getByRole("heading", { name: "Almost done" }).waitFor();
      await page.getByText(`${email} verified`).waitFor();
    });

    const mobile = `9${String(Date.now()).slice(-9)}`;
    await check("signup: details validate, then the Pet Parent account is created with mobile and address", async () => {
      await page.getByRole("button", { name: "Create account" }).click();
      await page.getByText("Enter your full name").waitFor();
      await page.getByLabel("Full name").fill("Asha  Patel");
      await page.getByLabel("Mobile number").fill("12345");
      await page.getByRole("button", { name: "Create account" }).click();
      await page.getByText("Enter a valid 10-digit Indian mobile number.").waitFor();
      await page.getByLabel("Mobile number").fill(mobile);
      await page.getByLabel("Address line 1").fill("12 MG Road");
      await page.getByLabel("City").fill("Surat");
      await page.getByLabel("Pincode").fill("395007");
      await page.getByLabel("Password", { exact: true }).fill(password);
      await page.locator('input[name="accept_terms"]').check();
      await shot(page, "03-signup-details");
      await page.getByRole("button", { name: "Create account" }).click();
      await page.waitForURL(/\/home$/);
      await page.getByRole("heading", { name: /^Good (morning|afternoon|evening), Asha$/ }).waitFor();
      await page.goto(`${BASE}/my-profile`);
      await page.getByRole("heading", { name: "Asha Patel" }).waitFor();
      await page.getByText("· Verified").waitFor();
      if (await page.getByText(/PP-\d{4}-\d{5}/).count()) throw new Error("ID shown on My profile");
      if ((await page.getByLabel("Mobile number").inputValue()) !== mobile) throw new Error("mobile not saved at sign-up");
      if ((await page.getByLabel("Address line 1").inputValue()) !== "12 MG Road") throw new Error("address not saved at sign-up");
    });

    await check("profile: email read-only; invalid pincode blocked; changes persist", async () => {
      if (!(await page.getByLabel("Email", { exact: true }).isDisabled())) throw new Error("email editable");
      await page.getByLabel("Pincode").fill("12345");
      await page.getByRole("button", { name: "Save changes" }).click();
      await page.getByText("Enter a valid 6-digit pincode.").waitFor();
      await page.getByLabel("Pincode").fill("395009");
      await page.getByLabel("Address line 1").fill("Adajan");
      await page.getByLabel("Preferred language").selectOption("gu");
      await page.getByRole("button", { name: "Save changes" }).click();
      await page.getByText("Profile saved.").waitFor();
      await page.reload();
      if ((await page.getByLabel("Pincode").inputValue()) !== "395009") throw new Error("pincode not persisted");
      if ((await page.getByLabel("Preferred language").inputValue()) !== "gu") throw new Error("language not persisted");
    });

    await check("profile has no password card (passwords change with Forgot password)", async () => {
      if (await page.getByLabel("New password", { exact: true }).count()) throw new Error("password card still shown");
      await shot(page, "04-profile");
    });

    await check("logged in: the landing page shows 'Open PyaarePets', not Log in / Sign up", async () => {
      await page.goto(`${BASE}/`);
      await page.getByRole("link", { name: "Open PyaarePets" }).waitFor();
      if (await page.getByRole("link", { name: "Log in" }).count()) throw new Error("Log in shown while logged in");
      if (await page.getByRole("link", { name: "Sign up" }).count()) throw new Error("Sign up shown while logged in");
      if (await page.getByText("Create free account").count()) throw new Error("hero sign-up button still shown");
      await shot(page, "05-home-logged-in");
      await page.getByRole("link", { name: "Open PyaarePets" }).click();
      await page.getByRole("heading", { name: /^Good (morning|afternoon|evening), Asha$/ }).waitFor();
    });

    await check("logged in: /sign-in and /signup go straight to /home", async () => {
      for (const route of ["/sign-in", "/signup"]) {
        await page.goto(`${BASE}${route}`);
        await page.waitForURL(/\/home$/);
        await page.getByRole("heading", { name: /^Good (morning|afternoon|evening), Asha$/ }).waitFor();
      }
    });

    await check("log out ends the session; home shows Log in / Sign up again", async () => {
      await page.goto(`${BASE}/account`);
      await page.getByRole("button", { name: "Log out" }).click();
      await page.getByRole("dialog", { name: "Log out?" }).getByRole("button", { name: "Log out" }).click();
      await page.waitForURL(/\/sign-in/);
      await page.goto(`${BASE}/my-profile`);
      await page.waitForURL(/\/sign-in/);
      await page.goto(`${BASE}/`);
      const header = page.getByRole("banner");
      await header.getByRole("link", { name: "Log in" }).waitFor();
      await header.getByRole("link", { name: "Sign up" }).waitFor();
    });

    await check("unknown email: 'No account found' with a link to sign up", async () => {
      await page.goto(`${BASE}/sign-in`);
      await page.getByLabel("Email", { exact: true }).fill(`nobody.${stamp}@example.com`);
      await page.getByLabel("Password", { exact: true }).fill("any-password-123");
      await page.getByRole("button", { name: "Log in" }).click();
      await page.getByText("No account found for this email.").waitFor();
      if ((await page.getByRole("link", { name: "Create an account" }).count()) < 1) throw new Error("no sign-up link");
      if (await page.getByText("Incorrect email or password.").count()) throw new Error("showed the wrong-password message");
    });

    await check("Google sign-in cancelled: back on Log in with a clear message (not Frappe's error page)", async () => {
      await page.goto(`${BASE}/api/method/frappe.integrations.oauth2_logins.login_via_google?error=access_denied&state=x`);
      await page.waitForURL(/\/sign-in\?google=cancelled$/);
      await page.getByText("Google sign-in was cancelled. Please try again.").waitFor();
    });

    await check("wrong password rejected; correct email+password logs in (Frappe built-in)", async () => {
      await page.goto(`${BASE}/sign-in`);
      await page.getByLabel("Email", { exact: true }).fill(email);
      await page.getByLabel("Password", { exact: true }).fill("wrong-password-123");
      await page.getByRole("button", { name: "Log in" }).click();
      await page.getByText("Incorrect email or password.").waitFor();
      await page.getByLabel("Password", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Log in" }).click();
      await page.waitForURL(/\/home$/);
      await page.getByRole("heading", { name: /^Good (morning|afternoon|evening), Asha$/ }).waitFor();
    });

    await check("forgot password: email code, new password, logged in", async () => {
      await page.goto(`${BASE}/account`);
      await page.getByRole("button", { name: "Log out" }).click();
      await page.getByRole("dialog", { name: "Log out?" }).getByRole("button", { name: "Log out" }).click();
      await page.waitForURL(/\/sign-in/);
      await page.getByRole("link", { name: "Forgot password?" }).click();
      await page.getByRole("heading", { name: "Forgot your password?" }).waitFor();
      await shot(page, "06-forgot-password");
      // Server-side resend cooldown is 5 minutes per email (counted from the signup code).
      await sleep(Math.max(0, signupCodeSentAt + 5 * 60 * 1000 + 2000 - Date.now()));
      await page.getByLabel("Email", { exact: true }).fill(email);
      const mark = logSize();
      await page.getByRole("button", { name: "Send code" }).click();
      await page.getByLabel("Code", { exact: true }).fill(await readOtp(email, mark));
      await page.getByRole("button", { name: "Verify" }).click();
      await page.getByLabel("New password", { exact: true }).fill(reset);
      await page.getByLabel("Confirm password").fill(reset);
      await page.getByRole("button", { name: "Save password" }).click();
      await page.getByText("Password changed. You're now logged in.").waitFor();
      await page.getByRole("button", { name: "Continue" }).click();
      await page.waitForURL(/\/home$/);
      await page.getByRole("heading", { name: /^Good (morning|afternoon|evening), Asha$/ }).waitFor();
    });

    await check("the reset password works for the next login", async () => {
      await page.goto(`${BASE}/account`);
      await page.getByRole("button", { name: "Log out" }).click();
      await page.getByRole("dialog", { name: "Log out?" }).getByRole("button", { name: "Log out" }).click();
      await page.waitForURL(/\/sign-in/);
      await page.getByLabel("Email", { exact: true }).fill(email);
      await page.getByLabel("Password", { exact: true }).fill(reset);
      await page.getByRole("button", { name: "Log in" }).click();
      await page.waitForURL(/\/home$/);
    });

    await check("guest API call to profile is refused by Frappe", async () => {
      const res = await (await browser.newContext()).request.get(`${BASE}/api/method/pyaarepets.api.profile.get_my_profile`);
      if (res.status() !== 403) throw new Error(`expected 403, got ${res.status()}`);
    });

    await check("installable app: manifest and icons load, service worker runs at /, offline page without internet", async () => {
      const phone = await browser.newContext({ ...devices["Pixel 7"] });
      const p = await phone.newPage();
      await p.goto(`${BASE}/sign-in`);
      const href = await p.locator('link[rel="manifest"]').getAttribute("href");
      const manifest = await (await phone.request.get(new URL(href, BASE).href)).json();
      if (manifest.start_url !== "/home" || manifest.display !== "standalone") throw new Error("unexpected manifest");
      for (const icon of manifest.icons) {
        const res = await phone.request.get(new URL(icon.src, new URL(href, BASE)).href);
        if (res.headers()["content-type"] !== "image/png") throw new Error(`icon ${icon.src}: ${res.status()}`);
      }
      const scope = await p.evaluate(async () => (await navigator.serviceWorker.ready).scope);
      if (scope !== `${new URL(BASE).origin}/`) throw new Error(`service worker scope ${scope}`);
      await p.reload(); // the worker now controls the page
      await phone.setOffline(true);
      await p.goto(`${BASE}/pets`);
      await p.getByRole("heading", { name: "You're offline" }).waitFor();
      await p.getByText("Check your connection and try again.").waitFor();
      await shot(p, "07-offline");
      await phone.setOffline(false);
      await p.getByRole("button", { name: "Try again" }).click();
      await p.waitForURL(/\/sign-in/); // back online: the real page loads (guest is sent to sign-in)
      await phone.close();
    });

    await check("chat alerts: the service worker shows a pushed message only while the app is closed", async () => {
      // Headless Chrome can't show notifications, so record what the worker asks to show.
      const ctx = await browser.newContext();
      const p = await ctx.newPage();
      const cdp = await ctx.newCDPSession(p);
      let registrationId;
      cdp.on("ServiceWorker.workerRegistrationUpdated", (e) => {
        for (const r of e.registrations) if (!r.isDeleted) registrationId = r.registrationId;
      });
      await cdp.send("ServiceWorker.enable");
      await p.goto(`${BASE}/sign-in`);
      await p.evaluate(() => navigator.serviceWorker.ready);
      const worker = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent("serviceworker"));
      await worker.evaluate(() => {
        self.shown = [];
        Object.defineProperty(self.registration, "showNotification", { value: async (title, options) => void self.shown.push({ title, ...options }) });
      });
      const alert = { title: "New message from Paws & Claws", body: "Is 5 pm free?", url: "/chats/CHAT-1", tag: "CHAT-1" };
      const deliver = (session) =>
        session.send("ServiceWorker.deliverPushMessage", { origin: new URL(BASE).origin, registrationId, data: JSON.stringify(alert) });
      await deliver(cdp);
      await p.waitForTimeout(500);
      if ((await worker.evaluate(() => self.shown.length)) !== 0) throw new Error("alert shown while the app is open");
      const blank = await ctx.newPage();
      const cdp2 = await ctx.newCDPSession(blank);
      await cdp2.send("ServiceWorker.enable");
      await p.close();
      await deliver(cdp2);
      await blank.waitForTimeout(800);
      const [shown] = await worker.evaluate(() => self.shown);
      if (shown?.title !== alert.title || shown.body !== alert.body || shown.tag !== alert.tag || shown.data?.url !== alert.url)
        throw new Error(`unexpected alert ${JSON.stringify(shown)}`);
      await ctx.close();
    });

    if (process.env.E2E_CHAT_PROVIDER) {
      await check("chat: parent messages a business, both see messages and photos live, with a banner and read ticks; the Inbox tab holds chats and enquiries", async () => {
        const login = async (usr, pwd, options = {}) => {
          const ctx = await browser.newContext(options);
          const r = await ctx.request.post(`${BASE}/api/method/login`, { form: { usr, pwd } });
          if (!r.ok()) throw new Error(`login ${usr}: ${r.status()}`);
          return ctx.newPage();
        };
        const parent = await login(email, reset, devices["Pixel 7"]);
        const biz = await login(process.env.E2E_CHAT_BUSINESS, process.env.E2E_CHAT_PASSWORD);
        await biz.goto(`${BASE}/business`);
        await biz.waitForLoadState("networkidle");
        await parent.goto(`${BASE}/care/${process.env.E2E_CHAT_PROVIDER}`);
        await parent.getByRole("button", { name: "Message" }).click();
        await parent.waitForURL(/\/chats\/CHAT-/);
        await parent.getByText("No messages yet. Say hello!").waitFor();
        await parent.getByRole("textbox", { name: "Message" }).fill(`Hello ${stamp}`);
        await parent.getByRole("button", { name: "Send" }).click();
        await parent.getByRole("img", { name: "Sent" }).waitFor();
        const banner = biz.getByRole("button", { name: /New message from/ });
        await banner.waitFor({ timeout: 10000 });
        await shot(biz, "08-chat-banner");
        await banner.click();
        await biz.getByText(`Hello ${stamp}`).waitFor();
        await parent.getByRole("img", { name: "Read" }).waitFor({ timeout: 10000 }); // ✓✓ once the business opens it
        await biz.getByRole("textbox", { name: "Message" }).fill("Hi! How can we help?");
        await biz.keyboard.press("Enter");
        await parent.getByText("Hi! How can we help?").waitFor({ timeout: 10000 });
        await parent.getByLabel("Add photo").setInputFiles(path.join(__dirname, "../public/icons/icon-192.png"));
        await biz.getByRole("img", { name: "Photo" }).waitFor({ timeout: 10000 });
        await shot(parent, "09-chat");
        await parent.goto(`${BASE}/home`);
        await parent.getByRole("navigation", { name: "Main" }).getByRole("link", { name: /^Inbox/ }).click();
        await parent.waitForURL(/\/chats$/);
        await parent.getByRole("heading", { name: "Inbox" }).waitFor();
        await parent.getByRole("navigation", { name: "Inbox" }).getByRole("link", { name: /^Enquiries/ }).click();
        await parent.waitForURL(/\/enquiries$/);
        await parent.context().close();
        await biz.context().close();
      });
    }

    if (process.env.E2E_CHAT_PROVIDER) {
      await check("business: dashboard cards open filtered Inbox lists; Reports filters by period and breed", async () => {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        const r = await ctx.request.post(`${BASE}/api/method/login`, { form: { usr: process.env.E2E_CHAT_BUSINESS, pwd: process.env.E2E_CHAT_PASSWORD } });
        if (!r.ok()) throw new Error(`login: ${r.status()}`);
        const biz = await ctx.newPage();
        await biz.goto(`${BASE}/business`);
        await biz.getByRole("heading", { name: "Today", level: 2 }).waitFor();
        if (await biz.getByText(/Verified/).count()) throw new Error("the dashboard still shows the verified badge");
        await shot(biz, "10-business-dashboard");
        await biz.getByRole("link", { name: /Waiting for your reply/ }).click();
        await biz.waitForURL(/\/business\/enquiries\?status=Submitted$/);
        await biz.getByText("Showing:").waitFor();
        await biz.getByRole("link", { name: "Show all" }).click();
        await biz.waitForURL(/\/business\/enquiries$/);
        await biz.getByRole("navigation", { name: "Main" }).first().getByRole("link", { name: "Reports" }).click();
        await biz.waitForURL(/\/business\/reports$/);
        await biz.getByRole("heading", { name: "Filters" }).waitFor();
        const result = biz.getByRole("heading", { name: /^(Summary|No enquiries match these filters)$/ });
        await result.waitFor();
        await biz.getByRole("radio", { name: "This year" }).click();
        await result.waitFor();
        const breeds = await biz.getByLabel("Breed").locator("option").allTextContents();
        if (breeds.length > 1) {
          await biz.getByLabel("Breed").selectOption({ label: breeds[1] });
          await biz.getByRole("button", { name: "Clear filters" }).first().waitFor();
        }
        await shot(biz, "11-business-reports");
        await ctx.close();
      });
    }

    await check("delete my account: deactivated at once and logged out; the login then says the account is disabled", async () => {
      const ctx = await browser.newContext({ ...devices["iPhone 13"] });
      const p = await ctx.newPage();
      await p.goto(`${BASE}/sign-in`);
      await p.getByLabel("Email", { exact: true }).fill(email);
      await p.getByLabel("Password", { exact: true }).fill(reset);
      await p.getByRole("button", { name: "Log in" }).click();
      await p.waitForURL(/\/home$/);
      await p.goto(`${BASE}/account`);
      await p.getByRole("button", { name: "Delete my account" }).click();
      const dialog = p.getByRole("dialog", { name: "Delete your account?" });
      await dialog.getByLabel("Type DELETE to confirm").fill("DELETE");
      await dialog.getByRole("button", { name: "Delete my account" }).click();
      await p.getByRole("dialog", { name: "Account deactivated" }).waitFor();
      await shot(p, "08-account-deleted");
      await p.getByRole("button", { name: "OK" }).click();
      await p.goto(`${BASE}/my-profile`);
      await p.waitForURL(/\/sign-in/);
      await p.getByLabel("Email", { exact: true }).fill(email);
      await p.getByLabel("Password", { exact: true }).fill(reset);
      await p.getByRole("button", { name: "Log in" }).click();
      await p.getByText(/disabled/i).first().waitFor();
      await ctx.close();
    });

    if (process.env.E2E_ADMIN_PASSWORD) {
      await check("staff: /app goes to Frappe's standard /login; Administrator reaches Desk", async () => {
        const staff = await (await browser.newContext()).newPage();
        await staff.goto(`${BASE}/app`);
        await staff.waitForURL(/\/login/);
        await staff.locator("#login_email:visible").fill("Administrator");
        await staff.locator("#login_password:visible").fill(process.env.E2E_ADMIN_PASSWORD);
        await staff.locator(".btn-login:visible").first().click();
        await staff.waitForURL(/\/(app|desk)(\/|$)/);
        await staff.close();
      });
    }

    if (SHOTS) {
      const desk = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
      const p = await desk.newPage();
      await p.goto(`${BASE}/sign-in`);
      await p.getByLabel("Email", { exact: true }).waitFor();
      await shot(p, "05-login-desktop");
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
