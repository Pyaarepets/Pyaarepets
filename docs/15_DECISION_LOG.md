# 15 — Decision Log

| Field | Value |
|---|---|
| **Purpose** | Records significant product and technical decisions (ADR-style), including pending ones |
| **Current status** | Active |
| **Last updated** | 2026-12-22 |
| **Dependencies** | All docs |
| **Owner** | Technical Architect (TBD) |

---

## 1. Purpose

This document preserves *why* things are the way they are. Agents must not reverse an `Accepted` decision without adding a new entry that supersedes it.

## 2. Current Status

11 accepted, 2 provisional (implemented by the CTO pending founder review), 4 pending. The founder decision session reached Topic 5, then paused on 2026-11-29 so the founder could start login/signup/profile development first (D-016).

## 3. Decision Statuses

`Proposed`, `Accepted`, `Rejected`, `Superseded by D-xxx`, `Deprecated`.

## 4. Decision Index

| ID | Title | Status | Date | Decided by |
|---|---|---|---|---|
| D-001 | Documentation in-repo is the single source of truth | Accepted | 2026-11-29 | Founder (brief) |
| D-002 | Existing Supabase app and production data are off-limits to development work and AI agents | Accepted | 2026-11-29 | Founder (brief) |
| D-003 | Frappe Framework is the backend | **Accepted** | 2026-11-29 | Founder |
| D-004 | Future of the existing Supabase app (separate / integrate / migrate) | Proposed | — | Pending (Topic 12) |
| D-005 | Hosting and infrastructure | Proposed | — | Pending (Topic 13) |
| D-006 | ERPNext is installed alongside Frappe | **Accepted** | 2026-11-29 | Founder |
| D-007 | Web frontend: Next.js (React + TypeScript) | **Superseded by D-022** | 2026-11-29 | Founder |
| D-008 | Mobile apps: React Native + Expo (Android + iOS) | **Accepted** | 2026-11-29 | Founder |
| D-009 | Shared API layer and consistent auth/permissions across web and mobile | **Accepted** | 2026-11-29 | Founder |
| D-010 | Which ERPNext modules are used | Proposed | — | Pending; decide per module |
| D-011 | Authentication: mobile + OTP signup; OTP, Google and email/password login | **Partly superseded by D-020** | 2026-11-29 | Founder |
| D-012 | Repository structure: Frappe app at repo root; `web/` (and later `mobile/`) as sub-folders | **Accepted** | 2026-11-29 | Founder (Frappe Cloud requires `pyproject.toml` at the app root) |
| D-013 | Guest (unauthenticated) OTP endpoints, rate limited | **Provisional** | 2026-11-29 | CTO, awaiting founder review |
| D-014 | Web session: same-origin proxy to Frappe, Frappe `sid` cookie | **Superseded by D-022** | 2026-11-29 | CTO, awaiting founder review |
| D-015 | SMS gateway provider for OTP | Proposed | — | Pending |
| D-016 | Start login/signup/profile development before the full blueprint is final | **Accepted** | 2026-11-29 | Founder |
| D-017 | Surat pilot offers every service type | **Accepted** | 2026-11-29 | Founder (Topic 5) |
| D-018 | Develop on **Frappe 16 + ERPNext 16** (not 15) | **Accepted** | 2026-11-29 | Founder |
| D-019 | `Pet Parent` DocType for Pet Parents only (replaces "PyaarePets Profile"); Service Providers get a separate DocType later | **Accepted** | 2026-11-29 | Founder |
| D-020 | Pet Parent signup and login by **email OTP** (Default Outgoing Email Account); mobile OTP "coming soon"; passwords on Frappe User | **Accepted** | 2026-11-29 | Founder |
| D-021 | Login page: Pet Parent / Service Provider switch (Service Provider "coming soon"); methods Email OTP, Mobile OTP (coming soon), Password, Google | **Accepted** | 2026-11-29 | Founder |
| D-022 | Web front-end = React SPA inside the Frappe app (Doppio + frappe-react-sdk), served by Frappe at pyaarepets.com main URLs; profile at `/my-profile`; `web/` (Next.js/Vercel) removed | **Accepted** | 2026-11-29 | Founder |
| D-023 | SEO: public pages as Frappe server-rendered web pages (sitemap/meta built in); React app only for logged-in/interactive pages; no Next.js | **Accepted** | 2026-11-29 | Founder |
| D-024 | React code organised in feature folders, each with its own `api.ts` (not one global API file) | **Accepted** | 2026-11-29 | Founder |
| D-025 | Our React login page moves to **`/sign-in`**; `/login` goes back to Frappe's standard page so staff (e.g. Administrator) can reach Desk at `/app` | **Accepted** | 2026-11-29 | Founder |
| D-026 | Build the M1.1 v3.1 design (screens + backend) on the accepted Frappe 16 + ERPNext 16 + React stack; the handover's Next.js/NestJS M2 proposal is not adopted | **Accepted** | 2026-12-02 | Founder |
| D-027 | Verifier, support and super-admin work happens in Frappe Desk (Service Provider form decisions, ERPNext Issue, standard lists/reports) instead of custom React admin screens | **Accepted** | 2026-12-03 | Founder ("I will use Frappe pages only") |
| D-028 | Support cases and listing reports are ERPNext **Issues** | Provisional | 2026-12-02 | CTO, awaiting founder review |
| D-029 | After sign-in, users land on the Home dashboard `/home` (was `/my-profile`); businesses land on `/business`. The onboarding step was removed by D-032 | **Accepted** | 2026-12-02 | Founder (design v3.1) |
| D-030 | Pet photos are public files so a passport link can show them; all other pet data, documents and evidence are private | Provisional | 2026-12-02 | CTO, awaiting founder review |
| D-031 | REST first: plain reads/writes use Frappe's `/api/resource`; custom whitelisted methods only for actions (sign-up, passport, enquiry status, submit, inbox, support) | **Accepted** | 2026-12-03 | Founder |
| D-032 | Consent is not stored: the Terms checkbox is required on the sign-up page only; onboarding and the consent fields were removed | **Accepted** | 2026-12-03 | Founder |
| D-033 | Account type chosen at sign-up (Pet Parent / pet-care business), and a Pet Parent can still "List your business" later; one login for both | **Accepted** | 2026-12-03 | Founder |
| D-034 | Breed and Service are master DocTypes (maintained in Desk); pet breed, provider services, enquiries and the provider **rate card** (service × breed or all breeds × amount) link to them | **Accepted** | 2026-12-03 | Founder |
| D-035 | No `ignore_permissions` except creating the User at sign-up and adding the Service Provider role; every other write runs with the user's permissions | **Accepted** | 2026-12-03 | Founder |
| D-036 | State is a dropdown using India Compliance's state list (GST-only entries left out); City stays free text. India Compliance itself is not installed | **Accepted** | 2026-12-03 | Founder |
| D-037 | Login = Google or email + password (Frappe's login); no email-code login. Sign-up = Google, or email + 6-digit code then account type, name, **password** and Terms. Mobile number removed everywhere for now (optional field kept on Pet Parent). Supersedes the login and mobile parts of D-020/D-033 | **Accepted** | 2026-12-09 | Founder |
| D-038 | Forgot password uses an emailed 6-digit code; after the code is verified the server issues Frappe's own reset key and the app calls Frappe's `update_password` (logs the user in, signs out other sessions). Limit: System Settings "password reset limit" (10/hour) per email | **Accepted** | 2026-12-09 | Founder |
| D-039 | Google sign-ups choose their account type and name on "Almost done" (`profile.complete_setup`); granting the Pet Parent / Service Provider role there is the same privileged role grant as D-035 | **Accepted** | 2026-12-09 | Founder |
| D-040 | A business has one or more categories (Table MultiSelect `categories`, locked after submission); required documents are the union of the categories' documents; search matches any category | **Accepted** | 2026-12-09 | Founder |
| D-041 | No renewal for verified businesses for now (field removed); the listing shows the rate card only (Services table removed); "From ₹X" is the lowest rate; the verified badge shows no date | **Accepted** | 2026-12-09 | Founder |
| D-043 | Emails use Frappe **Email Templates** ("PyaarePets Verification Code", "PyaarePets Welcome Pet Parent", "PyaarePets Welcome Business"), created once by the app and then edited only in Desk (not fixtures: fixtures overwrite Desk edits on every migrate). Layout (header, footer) is in code; the header shows the Website Settings app logo when set. A welcome email is queued once when an account is set up | **Accepted** | 2026-12-09 | Founder |
| D-044 | Deleting a pet deletes its health records, reminders, passport links and their files. Enquiries with providers are kept for the provider without the pet (pet link cleared, name shown as "Deleted pet"); open ones are cancelled and the provider is notified. The app lists what will be deleted before the owner confirms | **Accepted** | 2026-12-09 | Founder |
| D-045 | A Pet Parent account can't list a business: "List your business" is gone for Pet Parents and the server no longer offers a way to add the business role (`enable_business` removed). A business signs up with its own email. Existing accounts that are already both keep working. Narrows D-019 | **Accepted** | 2026-12-09 | Founder |
| D-046 | UI refresh: smaller corners (6/8/12/10 px) and 44 px controls; required fields get a red *; Home has a soft teal header band; page headers have no divider line; Account shows a profile header with pets/records/joined, grouped rows and a Log out button that asks to confirm in a bottom panel; pet actions (Edit, Delete) are in a ⋯ menu; Add pet asks for age (years and months, stored as an approximate date of birth) and weight (saved as the first weight record); the address stays optional on My profile | **Accepted** | 2026-12-09 | Founder |
| D-060 | Pet **age as years + months** (no date-of-birth picker); an estimated date of birth is stored so the age grows, and an exact date is kept when the age isn't changed. One **Inbox** tab (Chats, Enquiries, Appointments as link tabs; old /chats and /enquiries links unchanged) replaces the Enquiries and Chats tabs; Pet Parents get 5 bottom tabs, businesses 4; the Inbox badge counts unread messages plus enquiries waiting for you. Mobile number stays optional. Common breeds seeded once. | Accepted | 2026-12-15 | Founder (U1, U2, U4, U5, U11; details left to Claude) |
| D-058 | **Delete my account** uses Frappe's standard Personal Data Deletion Request: the user types DELETE, the account is deactivated and logged out at once, admins get a notification, Frappe emails a confirmation link, and an admin completes it in Desk (pet data deleted, business listing suspended, personal fields anonymised). Two approved `ignore_permissions` exceptions: inserting the request and disabling one's own User. | Accepted | 2026-12-15 | Founder (U7) |
| D-059 | UX review round: reminders keep **Mark done** with a **Snooze** menu (1/3/7 days, Dismiss); one **Passport** page replaces Passport + Share; Find care searches by **business name**; default services per category are seeded once at install; pages are lazy-loaded. | Accepted | 2026-12-15 | Founder (U3, U8, U9, U10) |
| D-061 | The admin dashboard becomes a Frappe **Workspace** "PyaarePets Admin" (System Manager only) in 5 sections: Pet Parents, Businesses, Enquiries, Help & Support, Safety & Accounts; the one-grid Dashboard is removed. New counts: Businesses Needing More Info, Live Businesses, Suspended Businesses, Enquiries Today, Enquiries Awaiting Business Reply, Listing Reports Open. "Help queries" now exclude listing reports, and "pending" = Open or On Hold. Supersedes the Dashboard and pending-help parts of D-050 | **Accepted** | 2026-12-15 | Founder |
| D-062 | Help & support: a case opens its own page (`/help/cases/<case>`) showing what the user wrote, when, and the status; replies don't come by email and aren't shown in the app. After sending: "Request sent. Your case number is … We usually reply within 2 working days, and we'll let you know here." In-app notifications when a request or report is received and when it is resolved or closed. The old admin Dashboard is removed on existing sites by an app-level patch (`patches/v0_2`) | **Accepted** | 2026-12-16 | Founder |
| D-063 | PyaarePets gets one app icon on the desk's Apps screen (standard `add_to_apps_screen`, paw logo), shown to platform staff only (System Manager, Verifier, Support Team). It opens Businesses, the one page every staff role can read, inside a **PyaarePets** Sidebar grouped as Admin · People · Activity · Support · Setup; Frappe hides items a role can't open. Separate icons per page and the retiring Desktop Icon grid were not used | **Accepted** | 2026-12-16 | Founder |
| D-066 | No Change password screen or row for anyone. A password is changed only through **Forgot password** (emailed code) | **Accepted** | 2026-12-22 | Founder |
| D-065 | Visitors (not logged in) never see a business's name, address or phone number, on screen or in any server response; they only learn how many businesses there are and are asked to sign up or log in. The Find care endpoints need a login; the one guest endpoint, `care.count_providers`, returns counts by category only. Limits D-023: no public provider profile pages. The landing page says "Now in Surat" | **Accepted** | 2026-12-22 | Founder |
| D-064 | Business dashboard + Reports (FEAT-027): the public badge reads **"Verified by Pyaare Pets" with "since <month>"** (supersedes D-041's "no date" for the badge) and no disclaimer; the verifier's approval note stays internal (`verified_scope` removed); the dashboard has no badge; a **Reports** business tab (tabs: Dashboard, Inbox, Reports, Account; Business details stays under Account). Report numbers are computed on the server for the signed-in business only: enquiries by day received, appointments / completed / no-shows by appointment day, India time; CSV built in the browser from the same rows. Nothing new is tracked (no listing views, earnings or reply time) | Accepted | 2026-12-16 | Founder ("yes, build all six with your picks") |
| D-057 | Chat live updates (Frappe socket.io) **stay on**, with no on/off switch: idle connections are cheap at the pilot's scale and Web Push doesn't use them. Revisit if thousands of people are online at the same time. | Accepted | 2026-12-14 | Founder |
| D-056 | Chat **read ticks** (✓ sent, teal ✓✓ read, live) and **phone alerts with standard Web Push** (VAPID keys in a Single DocType, `pywebpush`, a Push Subscription row per browser, the service worker shows the alert), no Firebase/FCM account. Alerts show the message (first 140 characters, or "Photo"; founder, 2026-12-14). Reverses D-054's "no read receipts". | Accepted | 2026-12-14 | Founder |
| D-055 | Chat **report and block**: either side can report a chat (reason + optional note); it is blocked at once for both sides and for that pair only (the parent can't start a new chat with that business; other chats are unaffected); all System Managers get a bell notification and "Reported Chats" on the admin dashboard counts blocked chats; only an admin unblocks. Account-wide action (disable or remove a user) is the admin's choice under the Terms. Older messages load 20 at a time. | Accepted | 2026-12-14 | Founder |
| D-054 | In-app **chat** between a Pet Parent and a business: one chat per parent and business, started by the parent with **Message** on the provider page; businesses see all their chats. Text and photos (JPG/PNG/GIF), simple send and receive: no read ticks, delivered status, typing indicator, editing or deleting. New messages arrive live (Frappe realtime) with an in-app banner, a browser notification while the tab is in the background (title only, no message text), an unread count on the Chats tab, and one bell notification per unread streak. No push when the app is closed | **Accepted** | 2026-12-13 | Founder |
| D-052 | The web app is also an installable **PWA** (manifest, icons, service worker at `/sw.js` served by Frappe) so it can be used on phones now. Expo apps (D-008) stay the long-term plan for later. No in-app install banner and no push notifications for now; offline = the app's files are cached and an offline page is shown, data is never cached | **Accepted** | 2026-12-13 | Founder |
| D-053 | Google sign-in failures return to our Log in page with a plain message. Frappe's Google callback is overridden with the standard `override_whitelisted_methods` hook (same redirect URI, Frappe's login logic unchanged); only the error handling differs | **Accepted** | 2026-12-14 | Founder |
| D-051 | Sign-up with email asks a Pet Parent for an **optional** mobile number and address (Address line 1, City, State, Pincode); both stay editable on My profile, where Mobile number is added. The mobile is unverified until an SMS gateway exists (D-015). Google sign-up stays simple: the name comes from the Google account; no password, mobile or address. Businesses give their address in the provider application. Supersedes the mobile part of D-037 and the "address only on My profile" part of D-046 | **Accepted** | 2026-12-11 | Founder |
| D-050 | The admin dashboard is a standard Frappe **Dashboard** ("PyaarePets Admin": Number Cards + Dashboard Chart) in Desk, not React. Only System Managers can open it. "Signed up today" = Pet Parent created today; "pending help" = Issue status Open (no staff reply yet), support cases and listing reports counted together | **Accepted** | 2026-12-11 | Founder |
| D-049 | Deleting a User (in Desk) deletes their Pet Parent profile and all their pet data: pets, health records, reminders, passport links and files. Providers keep their enquiries without the pet parent ("Deleted account"); open ones are cancelled | **Accepted** | 2026-12-10 | Founder |
| D-048 | Founder review round 4 designs: pet photos are standard File attachments on the Pet (max 10, private until chosen as profile photo); Allergy / Condition records have a status (Ongoing/Resolved) and use the record date as "Diagnosed on", with no next due date; "Add health record" and "Share passport" live on the pet page and on Home (with a "Which pet?" sheet when there are several pets); the Terms page gets a contents sidebar and numbered sections with the text unchanged | **Accepted** | 2026-12-10 | Founder |
| D-047 | No archive anywhere: pets are only edited or deleted. The Pet `status` field and the "active pets only" filters are removed; enquiries no longer require an active pet | **Accepted** | 2026-12-10 | Founder |
| D-042 | Health record files are attached on the record itself (Documents screen removed); My profile shows no ID, mobile or sign-in methods; Account has no sessions card; reminders keep snooze | **Accepted** | 2026-12-09 | Founder |

## 5. Decision Records

### D-001: Documentation is the single source of truth

- **Status:** Accepted (2026-11-29)
- **Context:** Multiple humans and AI agents will contribute. Shared, verified context prevents drift and false "done" claims.
- **Decision:** `README.md`, `CLAUDE.md`, `AGENTS.md`, and `docs/` are authoritative. Every change updates the docs in the same PR. Unknowns are marked TBD.
- **Consequences:** Doc updates are part of the Definition of Done.

### D-002: Supabase app and production data are off-limits

- **Status:** Accepted (2026-11-29)
- **Context:** A live Supabase app exists [STATED]. Accidental changes could harm users or data.
- **Decision:** No modification of the Supabase app. No production DB access. No deployments. No credential exposure. No direct pushes to `main`.
- **Consequences:** Any Supabase information must be supplied by a human as sanitised exports.

### D-003: Frappe Framework is the backend

- **Status:** Accepted (2026-11-29), by the founder in the decision session (Topic 1)
- **Context:** The platform needs data models, workflows, roles and permissions, an admin capability, and APIs for multiple clients.
- **Options considered:** Frappe Framework; continue on Supabase; other frameworks (for example Django or Node.js).
- **Decision:** Frappe Framework is the backend technology for PyaarePets.
- **CTO notes given at decision time:** strong built-in roles, permissions, admin, and APIs. Trade-off: smaller hiring pool for Frappe skills.
- **Open items:** Frappe version (it must be compatible with ERPNext).
- **Consequences:** Backend logic is built as a custom Frappe app. The DocType Catalog and permission matrix become the core design artefacts.

### D-004: Future of the Supabase app (Proposed)

- **Options:** (a) keep separate, (b) integrate, (c) migrate data and retire it.
- **Decision:** TBD (Topic 12).

### D-005: Hosting (Proposed)

- **Options:** Frappe Cloud, self-hosted (VPS/Docker), other.
- **Decision:** TBD (Topic 13).

### D-006: ERPNext is installed alongside Frappe

- **Status:** Accepted (2026-11-29), by the founder (Topic 2)
- **Context:** Provider businesses need operational capabilities (for example inventory, accounting, teams) that ERPNext already provides.
- **Options considered:** Frappe only (the CTO's recommendation for a lighter start); Frappe + ERPNext.
- **Decision:** Use **Frappe + ERPNext**. The founder chose this over the Frappe-only recommendation.
- **Consequences:** Heavier installation and upgrade path. Frappe and ERPNext versions must be kept in lockstep. Custom marketplace features remain in the PyaarePets custom app; ERPNext core is not modified.
- **Open item:** module selection → D-010.

### D-007: Web frontend is Next.js (React + TypeScript)

- **Status:** Accepted (2026-11-29), by the founder (Topic 3)
- **Context:** A premium, customer-facing web experience is needed. SEO matters for local discovery.
- **Options considered:** Next.js; plain React SPA; Frappe UI (Vue); Frappe Web Pages / Portal.
- **Decision:**
  - Use **Next.js with React + TypeScript** for the web application.
  - Build it premium, responsive, and mobile-first.
  - It serves Pet Parents, Pet Service Providers, Provider Staff, and Admin roles.
  - It integrates with Frappe + ERPNext only through secure APIs.
  - **Frappe UI and Frappe Web Pages are not used as the primary frontend.**
- **Consequences:** A separate frontend codebase that must stay in sync with backend API contracts. The role of Frappe Desk (for example internal operations) is still to be decided (Topic 9).

### D-008: Mobile apps are React Native + Expo

- **Status:** Accepted (2026-11-29), by the founder (Topic 4)
- **Decision:** Build dedicated **Android and iOS apps with React Native + Expo**. They reuse the same Frappe backend, business logic, authentication, and APIs. **The web frontend will not be repurposed as the mobile app.**
- **Consequences:** A third codebase. App store accounts and a release process are needed (Topic 17). React and TypeScript skills are shared with the web app.

### D-058: Delete my account (Frappe Personal Data Deletion Request)

- **Status:** Accepted (2026-12-15), by the founder (U7: "standard … user will get deactivated and this data will go to admin as notification … list of disabled accounts")
- **Context:** Users could only ask support to delete an account.
- **Decision:** Account → Delete my account → type DELETE. Server: a Personal Data Deletion Request (Frappe standard, its own confirmation email), the User disabled and sessions cleared, System Managers notified. Admin cards "Account Deletion Requests" and "Deactivated Accounts". When the request reaches Deleted, `services.accounts.complete_deletion` deletes the Pet Parent (pets, records, chats) and suspends the business listing; `user_data_fields` redacts the listing's contact fields. Staff accounts are closed in Desk.
- **Consequences:** Needs outgoing email (KI-057). `ignore_permissions` only for the request insert and the self-disable (a user has no rights on either).
- **Related tasks / PRs:** FEAT-022

### D-056: Read ticks and Web Push alerts for chat

- **Status:** Accepted (2026-12-14), by the founder ("yes approve … read ticks and push notifications")
- **Context:** Without ticks people can't tell whether a business saw their message; without push, nobody hears about a message while the app is closed (KI-046).
- **Options considered:** push via (A) standard Web Push with our own VAPID keys, (B) Firebase Cloud Messaging, (C) Frappe's push relay (uses Firebase too).
- **Decision:** Ticks from `parent_last_read_on` / `provider_last_read_on`, updated live with a `chat_read` event. (A) for push: free, no outside account, works in Chrome, Edge, Firefox, Samsung Internet and Safari (iPhone after "Add to Home Screen"). The browser vendors run the delivery (Chrome uses Google's push service behind the scenes), but we only talk to the open Web Push protocol. Alerts say "New message from …" with the message (first 140 characters, or "Photo"), like WhatsApp (founder, 2026-12-14; first built without the text).
- **Consequences:** New dependency `pywebpush`; needs HTTPS and the background worker; keys must be kept in backups. The tab-only browser notification was replaced by push.
- **Related tasks / PRs:** FEAT-021, Pyaarepets/Pyaarepets#15

### D-055: Chat report and block

- **Status:** Accepted (2026-12-14), by the founder ("block start immediately", "only admin can unblock", "blocked for this chat only … like Instagram and WhatsApp", "one count on my workspace", account action "is admin choice")
- **Context:** The chat had no way to deal with misuse (KI-047).
- **Options considered:** block after admin review vs at once; unblock by the reporter vs admin only; block per pair vs platform-wide.
- **Decision:** At once, per pair, admin-only unblock. Report fields live on the Chat (reason and note at permlevel 1); `report_chat` blocks and notifies System Managers; a "Reported Chats" Number Card on the PyaarePets Admin dashboard. No ERPNext Issue (the chat itself is the record). Disabling or removing an account stays a manual admin action in Desk.
- **Consequences:** Staff can read reported chats in Desk, so the Privacy Policy needs a line on this (legal text is the founder's to approve). The other side learns of the block when they open the chat or try to send.
- **Related tasks / PRs:** FEAT-021, Pyaarepets/Pyaarepets#15

### D-054: Simple in-app chat between Pet Parents and businesses

- **Status:** Accepted (2026-12-13), by the founder ("simple send and receive", "notification like WhatsApp", "KISS", then "take reference from other apps … simple yet full functional … lightweight and fast" and "create a PR")
- **Context:** Parents and businesses can only exchange one enquiry message and one reply. The founder wants a chat like other apps, without read receipts.
- **Options considered:** (A) Own Chat + Chat Message DocTypes with Frappe realtime; (B) the Raven app (team chat, another app to maintain); (C) WhatsApp Business API (vendor, cost, templates; better for notifications).
- **Decision:** (A). Two DocTypes in Providers; REST for reading and sending (permission hooks: only the two participants); two small actions (`start_chat`, `mark_chat_read`); `frappe.publish_realtime` to both users after commit; the React app turns on Frappe's socket (namespace = site name, set by the served page). Enquiries stay as they are. Browser notifications show only "New message from …" so message text (possibly health details) never appears on a lock screen, in line with the "notifications never include health details" note.
- **Consequences:** Works on the existing stack with no new service or cost; needs Frappe's socket.io process running in production (Frappe Cloud runs it). No alert when the app is fully closed until push notifications are added (KI-046).
- **Related tasks / PRs:** FEAT-021

### D-052: The web app is an installable PWA now; Expo apps later

- **Status:** Accepted (2026-12-13), by the founder
- **Context:** The founder wants to use PyaarePets on phones now. D-008's Expo apps (FEAT-004) are a second codebase and weeks of work.
- **Options considered:** (A) PWA on the existing React app; (B) A wrapped for the app stores (Play TWA, iOS Capacitor; Apple may reject a website wrapper); (C) Expo apps now (D-008).
- **Decision:** (A). A web app manifest (name, teal paw icons, opens `/home` full screen), an iPhone home-screen icon, and a small service worker served by Frappe at `/sw.js` (a `www` file, like Frappe's own `/website_script.js`) so its scope is the whole site. It caches only Vite's hashed build files (at most 60) and shows "You're offline" when a page can't load; pages and API calls always go to the server. No in-app install banner (the phone's own install is used) and no push notifications for now. **Expo (D-008) is kept for later**; the "web frontend will not be repurposed" line in D-008 is relaxed only for this PWA.
- **Consequences:** One codebase serves desktop and phone. Install needs HTTPS, so phones can install it only once the site is hosted (D-005, KI-038). iPhone install is manual (Safari, Share, Add to Home Screen) (KI-039). No store listing.
- **Related tasks / PRs:** FEAT-018

### D-009: Shared API layer and consistent security across clients

- **Status:** Accepted (2026-11-29), by the founder (as part of Topics 3–4)
- **Decision:**
  - Frappe REST APIs plus custom secure APIs form the single communication layer.
  - APIs are designed so that both Next.js and React Native can consume them.
  - Authentication, authorisation, validation, and role-based permissions are consistent across web and mobile, and are enforced server-side.
- **Consequences:** API design is a first-class deliverable, documented in [08_API_DOCUMENTATION](08_API_DOCUMENTATION.md). The concrete authentication mechanism is pending (D-011).

### D-010: ERPNext module selection (Proposed)

- **Candidates:** Accounting & GST invoicing, CRM, HR/Employees, Inventory/Selling.
- **Founder position (2026-11-29):** "Not sure yet". Decide module by module later. The founder has stated that inventory is a backend responsibility; whether it uses ERPNext Stock or custom DocTypes is TBD.
- **CTO recommendation given:** start with Accounting & GST invoicing and enable the others as needed.

### D-011: Authentication methods

- **Status:** Accepted (2026-11-29), by the founder
- **Decision (founder's words, summarised):**
  - **Signup is mobile number + OTP only.** A successful signup creates the Frappe User.
  - The OTP is stored in **Frappe's Redis cache**.
  - **Login options:** mobile + OTP, **Google**, and **email + password**. Google and email/password use **Frappe's built-in features** (Social Login Key; `/api/method/login`), not custom code.
  - No SMS gateway exists yet, so SMS delivery is deferred (D-015).
- **Implementation notes (FEAT-001):**
  - Only an HMAC of the OTP is cached. Limits: 5-minute expiry, 5 wrong attempts, 30-second resend cooldown, 5 sends per hour per number, plus Frappe's IP rate limiter.
  - Users who sign up without an email get an internal placeholder login id (`u-<random>@users.pyaarepets.invalid`). Adding an email in the profile renames the Frappe User to that email, which is what enables Frappe's email/password and Google logins.
  - Frappe's own website/OAuth self-signup is disabled on install, so mobile + OTP is the only signup path. Google can log in existing accounts only.
- **Consequences:** Google needs a Social Login Key configured by an admin (FEAT-003). Production needs an SMS provider (D-015).

### D-012: Repository structure (Provisional)

- **Status:** Accepted (2026-11-29). The first version put the app in `backend/pyaarepets/`. Frappe Cloud rejected it ("pyproject.toml does not exist in app directory"), and the founder asked for `pyproject.toml` at the app root.
- **Decision:** the repository root **is** the Frappe app (`pyproject.toml`, `pyaarepets/`). `web/` holds Next.js; `mobile/` will hold Expo later.
- **Why:** API contracts, docs and the three clients change together. One PR can update all of them (mitigates KI-007).
- **Trade-off:** the Frappe app's repo also carries the web code. Frappe ignores it, and the Python wheel contains only `pyaarepets/` (verified).

### D-013: Guest OTP endpoints (Provisional)

- **Status:** Provisional (2026-11-29), CTO
- **Decision:** `send_otp`, `verify_otp`, `complete_signup` and `get_social_login_providers` are `allow_guest=True`, because they must work before login. Each one is rate limited and validates all input. No other guest endpoints are allowed without a new Decision Log entry.

### D-014: Web session handling (Provisional)

- **Status:** Provisional (2026-11-29), CTO
- **Decision:** the browser only talks to the Next.js origin. Next.js rewrites `/api/method/*`, `/api/resource/*` and `/files/*` to Frappe. Frappe's own HttpOnly `sid` cookie is the session, the same mechanism Frappe's Google login and password login already use.
- **Why:** no custom tokens, and it reuses Frappe's session security. Google OAuth redirects work unchanged.
- **Mobile (later):** the Expo app can use the same session (store `sid` in secure storage), or Frappe OAuth bearer tokens. This is to be decided when mobile work starts.

### D-015: SMS gateway (Proposed)

- **Candidates:** MSG91, Twilio, Gupshup, or others. DLT registration is required for transactional SMS in India.
- **Decision:** TBD. Until then, OTPs are only printed to the server log in developer mode, and sending fails closed elsewhere.

### D-016: Start auth/profile development early

- **Status:** Accepted (2026-11-29), by the founder ("let's first create login and signup page and profile, then we will decide next thing").
- **Scope:** only login, signup and profile (FEAT-001). All other application development still waits for blueprint approval.

### D-017: Every service type in the Surat pilot

- **Status:** Accepted (2026-11-29), by the founder (Topic 5)
- **Decision:** the pilot covers all service types (grooming, veterinary, boarding, daycare, training, walking/sitting, transport, and others).
- **CTO note given at decision time:** a narrower start (2–3 types) would be faster and lower-risk. The founder chose all.

### D-018: Frappe 16 + ERPNext 16

- **Status:** Accepted (2026-11-29), by the founder ("we are using frappe-16 for this development").
- **Decision:** target Frappe 16 and ERPNext 16 (Python 3.14, Node 24). `pyproject.toml` declares `frappe = ">=16.0.0,<17.0.0"` and `requires-python = ">=3.14"`.
- **Context:** Frappe Cloud rejected the app on a v16 bench because it only allowed Frappe 15. FEAT-001 had been built and tested on Frappe 15.
- **Consequences:** the full test suite must be re-run on a Frappe 16 site (FEAT-008); until then v16 compatibility is unverified.

### D-019: Pet Parent DocType

- **Status:** Accepted (2026-11-29), by the founder: "This will be only Pet Parents… service provider there will be different name… make this doctype proper and suitable with Frappe guidelines… Pet Parent will be linked with this user and password set will be in user."
- **Decision:**
  - `Pet Parent` (module PyaarePets, naming `PP-.YYYY.-.#####`), linked 1:1 to a Frappe `User`.
  - Login, password and roles stay on `User`.
  - No account-type field; the role `Pet Parent` is assigned at signup.
  - Preferred language links to Frappe's `Language`.
  - Typed controller, record-level permission hooks, Frappe 16 test classes.
  - Migration patch `v0_2.migrate_pyaarepets_profile_to_pet_parent` copies old rows and deletes "PyaarePets Profile". Verified on a v16 site: 17 → 17.

### D-020: Email OTP for Pet Parents

- **Status:** Accepted (2026-11-29), by the founder ("Option 2… at their email, that is what is checkup of correct email"; "show this mobile no button but that is coming soon and for now we will have this email").
- **Decision:**
  - **Signup:** email → 6-digit code by email → name + mobile number (stored *not verified*).
  - **Login:** email → code by email.
  - Codes are sent with Frappe `sendmail` via the site's **Default Outgoing Email Account** (the founder's Gmail). The body is redacted from Email Queue after sending.
  - Mobile OTP is shown as "coming soon" until an SMS gateway exists (D-015).
- **Supersedes:** D-011's "signup is mobile + OTP only". Email/password and Google (Frappe built-ins) remain.
- **Trade-offs:** email enumeration (KI-017); Gmail sending limits (KI-018).

### D-021: Login page options

- **Status:** Accepted (2026-11-29), by the founder ("option 1 – yes").
- **Decision:**
  - A Pet Parent / Service Provider switch; Service Provider shows "coming soon".
  - Pet Parent methods: **Email OTP** (default), **Mobile OTP** (visible, "coming soon"), **Password**, plus **Continue with Google** when configured.

### D-022: React app served by Frappe

- **Status:** Accepted (2026-11-29), by the founder. Their Frappe site is hosted at pyaarepets.com, and they want the UI there, not on Vercel.
- **Choices (asked before building):**
  - React inside Frappe (not Frappe UI/Vue or Jinja pages);
  - main URLs `/`, `/login`, `/signup`, `/my-profile`, `/terms`, `/privacy`;
  - remove `web/`;
  - create it with Doppio `bench add-spa --framework react --typescript --tailwindcss` (Frappe core has no React command);
  - use `frappe-react-sdk`.
- **URL note:** Frappe core already owns `/profile` (a route rule to its "me" page), so the founder chose `/my-profile`.
- **How it works:**
  - `bench build` runs the root `package.json` `build` → `frontend/` Vite build → `pyaarepets/public/frontend/` + `www/frontend.html`.
  - `website_route_rules` map the URLs to that page, and `website_user_home_page = "frontend"` makes it the home page.
  - The browser uses Frappe's own `sid` cookie and CSRF token (rendered into the page). No proxy.
- **Separable later:** `VITE_FRAPPE_URL` is the only host setting. The steps for separate hosting are in KI-022.
- **Supersedes:** D-007 (Next.js/Vercel) and D-014 (proxy session).

### D-023: SEO approach

- **Status:** Accepted (2026-11-29), by the founder ("I want SEO"; chose option A).
- **Options considered:**
  - **A:** React (logged-in) + Frappe server-rendered public pages, on one deploy.
  - **B:** Next.js on Vercel, with two deploys.
  - **C:** Next.js static export served by Frappe. Live data needs rebuilds, and there is no Frappe tooling for it.
- **Decision:** A. Next.js cannot run its server inside Frappe Cloud.
- **Consequences:**
  - The home page `/` should move from the React app to a Frappe server-rendered page (FEAT-012, needs approval).
  - Provider and service pages will use DocType web views.

### D-024: Feature folders in the React app

- **Status:** Accepted (2026-11-29), by the founder ("don't make all backend calls in one file").
- **Decision:** `frontend/src/features/<feature>/{api.ts, components/, pages/, __tests__/}`; shared UI in `components/`, shared helpers in `lib/`.

### D-026: Build design v3.1 on Frappe + React

- **Status:** Accepted (2026-12-02), by the founder: "use this document and create these designs, and as per the design create backend DocTypes and fields… Frappe and ERPNext version 16". The founder also answered "yes" to staying on Frappe + React and to starting with the pet-parent slice.
- **Context:** The handover PDF (29 Nov 2026) proposes a new Next.js / NestJS / Cloud SQL platform (M2). This repo had already accepted Frappe + React (D-003, D-022, D-023).
- **Decision:** Implement the v3.1 screens and their data model in this repo (FEAT-013). For this task the founder waived the per-screen approval rule (CLAUDE.md §15); all other rules (tests, Frappe standards, no deployment) still applied.
- **Consequences:** M2 infrastructure items in the handover (Terraform, Cloud Run, Identity Platform) are not part of this stack. Admin screens follow D-027.

### D-027 / D-028 / D-030 (provisional, need founder review)

- **D-027:** Frappe Desk already gives staff lists, filters, forms, audit (Version / track changes) and two-factor login, so building separate React admin screens would duplicate it. Verifiers decide on the Service Provider form (buttons call `record_decision`, which requires a reason).
- **D-028:** ERPNext's Issue (with Issue Types) is the standard support ticket; the Support Team role already exists.
- **D-030:** Without public photos a passport link could not show the pet. Risk is low (a pet photo); everything else stays private. Alternative: serve the photo through the passport token (more code).

## 6. Template

```markdown
### D-xxx: <Title>
- **Status:** Proposed | Accepted | ...  (date)
- **Context:**
- **Options considered:**
- **Decision:**
- **Consequences:**
- **Related tasks / PRs:**
```

## 7. Pending Decisions

D-004, D-005, D-010, D-015; founder review of the provisional D-013, D-014, D-028 and D-030; and founder session Topics 5 (remaining parts) to 17.

## 8. Related Documents

[System Architecture](04_SYSTEM_ARCHITECTURE.md) · [Product Vision](01_PRODUCT_VISION.md) · [Development Progress](13_DEVELOPMENT_PROGRESS.md)
