# 16 — Changelog

| Field | Value |
|---|---|
| **Purpose** | Human-readable record of notable changes, per release |
| **Current status** | Active. No releases yet. |
| **Last updated** | 2026-12-22 |
| **Dependencies** | [Development Progress](13_DEVELOPMENT_PROGRESS.md), [Deployment Guide](12_DEPLOYMENT_GUIDE.md) |
| **Owner** | Tech Lead (TBD) |

---

## 1. Purpose

This changelog follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and uses [Semantic Versioning](https://semver.org/) once releases begin.

## 2. Current Status

No application has been released. Versioning starts at the first release (TBD).

## 3. Entries

### [Unreleased]

#### Changed (FEAT-028, 2026-12-22)

- **Security**: categories, search and business details (including the phone number) are returned only to logged-in people. Before, anyone could read them from the API (D-065).
- **Business dashboard**: "Waiting for your reply" comes first, numbers sit two to a row on phones, and "Edit listing" opens Business details from the dashboard.
- **Landing page** for visitors: how many verified businesses there are, by category. Choosing one asks to sign up or log in, then opens Find care on that category. With no businesses yet, the list of services shows as before.
- **Business Account menu**: "Your business" is gone (it opened the Dashboard tab); "Business details" says what is inside.
- Landing page says "Now in Surat". Find care says "1 business found" (was "provider").

#### Fixed (BUG-004, second security and wording pass, 2026-12-20)

- **Security**: a new chat always starts empty (no made-up last message or unread count); only the verification team can change a business's review history or verifier; a reminder can only link to a record of the same pet; new passport links start unviewed. One shared helper empties system-only fields on every new record.
- **Notifications say who did what**: "Paws & Claws Grooming proposed an appointment for Milo", "Appointment confirmed for Milo", "We need more information to review Paws & Claws Grooming", "Your support request ISS-… has been resolved" (before: "Enquiry update: Appointment Proposed", "is now more info needed"). Reminder and enquiry emails share one short email with a link to the page.
- **Wording**: Pet Parent screens and messages say "business" instead of "provider"; the landing and sign-in pages no longer promise booking, and the landing chips show the real categories; clearer error messages (for example "This chat isn't available to your account." instead of "Not your chat.", "Open it from your Inbox." instead of "from Chats").
- **Errors**: a page that fails to load shows "This page couldn't load" with a Reload page button instead of a blank screen.
- **Clean-up**: removed the unused `QuickLink` component and needless exports.

#### Fixed (BUG-003, security and UX audit, 2026-12-20)

- **Security**: an enquiry can only be sent by a Pet Parent about one of their own pets, never to their own business, and always starts as Submitted (a business owner could otherwise read another parent's contact and pet health details, KI-064). A new business application can't carry made-up review history.
- **Enquiry update emails**: the "Enquiry updates" setting now works: Pet Parents get an email when a business replies, proposes a time or declines.
- **Wording**: businesses see "<pet> has no vaccinations or allergies recorded yet" instead of "Health records not shared" when the parent shared them but none exist; Account's "Profile and password" is now "Personal details"; reminder texts say reminders also come on the due date; long page titles wrap instead of being cut off.

#### Added and changed (FEAT-027, business dashboard and reports, 2026-12-16)

- **Business dashboard**: Today (appointments, new today, waiting for your reply, with lists), This month against last month (▲/▼), conversion, no-shows, declined, cancelled and most-asked-for services, Upcoming with Tomorrow / Next 7 days / Next 30 days, and the listing status. Every number and row opens the matching Inbox list. The verified badge and Edit listing link are gone from the dashboard.
- **Reports** (new business tab: Dashboard, Inbox, Reports, Account): pick a period (this month, last month, last 3 months, this year or custom dates) and filter by status, service, species and breed; see totals, by month, by service, by breed and every enquiry; download CSV (no phone numbers or health records).
- **Enquiry screen** for businesses: plain status words ("Needs your reply", "Waiting for parent", "Didn't turn up"), a What's next line, labelled Request, Pet, Your response and Private note sections, separate Reply and Propose tabs, and a confirmation before Decline.
- **Verified badge**: "Verified by Pyaare Pets" with "since <month>" on the provider page; the disclaimer line is removed. The verifier's approval note is no longer shown publicly.

#### Added (FEAT-026, 2026-12-16)

- **PyaarePets on the Desk home**: a paw icon next to ERPNext (staff only) opens PyaarePets with a sidebar of every page (Admin, Pet Parents, Pets, Businesses, Enquiries, Chats, Help queries, Deletion requests, Breeds, Services, Service Categories, Users), so nothing needs searching.

#### Added (FEAT-025, 2026-12-16)

- **Support request page**: tap a case in "My cases" to see what you wrote, when, and its status.
- **Support notifications**: you're notified when we receive your request or report, and when it's resolved or closed.
- After sending: "Request sent. Your case number is … We usually reply within 2 working days, and we'll let you know here."
- The old one-grid admin Dashboard is removed from existing sites on update.

#### Changed (FEAT-024, 2026-12-15)

- **Admin dashboard in sections**: Desk → PyaarePets Admin is now a workspace with Pet Parents, Businesses, Enquiries, Help & Support and Safety & Accounts. New counts: businesses needing more info, live and suspended businesses, enquiries today, enquiries awaiting the business's reply, open listing reports. Help queries no longer include listing reports, and "pending" now also counts cases On Hold.
- A thin line separates each section of the admin workspace.

#### Changed and fixed (BUG-002, 2026-12-15)

- **Business details** (was the Listing tab) is now under Account; the business tab bar is Dashboard, Inbox, Account.
- **Dark mode**: the Terms "Back to top" button, the photo-count badge and the dimmed background behind panels now read correctly.
- **Help & support**: removed the "Don't include passwords or full card numbers." note.

#### Fixed (BUG-001, 2026-12-15)

- **Back arrow** at the top of a page now returns to the page you came from (as the browser's Back button does), e.g. from an enquiry opened in Notifications back to Notifications. Opened directly from a link, it still goes to the parent page. After saving a health record, Back no longer reopens the finished form.
- **Notifications**: removed the "Emails and notifications never include health details" note.

#### Added and changed (FEAT-023, Inbox and age, 2026-12-15)

- **Inbox**: Chats, Enquiries and Appointments are now one Inbox tab with a count on each; the Inbox badge counts unread messages plus enquiries waiting for you (a time to confirm, or a new enquiry to answer).
- **Bottom tabs**: five for Pet Parents (Home, Pets, Find care, Inbox, Account), four for businesses; larger, with a highlighted pill on the current tab.
- **Pet age** in years and months (e.g. "1 yr 4 months"); no birth date needed.
- **Breeds**: 30 common dog and 9 cat breeds to choose from.

#### Added and changed (FEAT-022, UX review round, 2026-12-15)

- **Delete my account** on Account: type DELETE; the account is turned off and you're logged out straight away, you get an email to confirm, and our team then deletes your data. Admins see "Account Deletion Requests" and "Deactivated Accounts" on the dashboard.
- **Find care**: search by business name.
- **Reminders**: Mark done plus one Snooze menu (1, 3 or 7 days, or Dismiss).
- **Passport**: one page: choose what's shared and create the link; with a live link, the QR code, Copy link, Change what's shared and Turn off link.
- **Rate card**: default services for every category; a clear message instead of "Loading services…" forever when none exist.
- **Faster**: pages load on demand (smaller first download), the account loads in the first request, the pet profile reads a stored record count, chats and master lists aren't refetched after each save, the daily reminder job uses two queries, and new database indexes on the owner fields.
- **Fixed**: deleting a pet, reminder, record or photo no longer refetches the deleted item (two errors in the console) or briefly shows it in the list; the Listing page now names the browser tab.

#### Added (FEAT-021, read ticks and phone alerts, 2026-12-14)

- **Read ticks** on your own chat messages: grey ✓ when sent, teal ✓✓ once the other person has opened the chat, updated live.
- **Phone alerts** with standard Web Push (no Firebase): after "Turn on notifications", a new message alerts the phone or computer even when PyaarePets is closed ("New message from …" with the message; tap to open the chat). One alert per chat, replaced by the newest; nothing while the app is open (the in-app banner shows instead). iPhones need PyaarePets added to the Home Screen. Logging out stops alerts on that device.
- Terms, Privacy and Personal Information: "If a chat is reported, our team may read it to review the report." Effective date now 14 December 2026.

#### Added (FEAT-021, report and block, 2026-12-14)

- Chat **Report and block** (⋯ menu in a conversation): pick a reason (Spam, Abusive or rude, Fraud or scam, Other) and add an optional note. The chat closes at once for both sides ("You blocked this chat. Our team will review your report." / "This chat is no longer available."), only for that pet parent and business. Admins get a bell notification, and the PyaarePets Admin dashboard shows a **Reported Chats** count; an admin unblocks by unticking Blocked on the chat in Desk.
- Older messages load 20 at a time (was 30).
- The ⋯ menu is now one shared component (pet profile and chat).

#### Changed (FEAT-021 follow-up, 2026-12-14)

- Chat is faster and lighter: opening a chat, sending and receiving now cost one request or none (messages, unread counts and the Chats list update in place instead of reloading everything); earlier messages load one page at a time; photos are shrunk in the browser (max 1600 px JPEG) before upload; only signed-in people open a live connection.
- Photos in chat can be up to **5 MB** (was 10 MB), checked in the app and on the server.
- Phones: a conversation fills the screen (no bottom tabs), always opens at the newest message and stays there as photos load or the keyboard opens; Enter adds a line and the Send button sends; the message box uses 16 px text so iPhones don't zoom in.

#### Added (FEAT-021, 2026-12-13)

- **Chat** between Pet Parents and businesses. A parent taps **Message** on a provider's page; both sides get a **Chats** tab (with an unread count) listing every conversation with the last message and time. Send text or a photo; messages appear instantly on both sides. New messages show a banner in the app and a browser notification when the tab is in the background (after the user turns notifications on); the bell gets one notice per unread streak. No read ticks or typing indicators (by design).
- The Enquiries tab and the "Send enquiry" button now use a calendar icon, so they aren't confused with Chats.
#### Fixed (FEAT-020, 2026-12-14)
- Google sign-in that is cancelled, expired, refreshed or refused now returns to Log in with a plain message ("Google sign-in was cancelled. Please try again.", "That Google sign-in has expired. Please try again." …) instead of Frappe's error page or a server error.
- A disabled account and turned-off Google sign-ups get their own message on Log in.
- A new Pet Parent who signs up with Google from a link (e.g. Reminders) lands on that page after "Almost done", not on Home.

#### Fixed (FEAT-019, 2026-12-13)
- Log in with an email that has no account now says "No account found for this email" with a **Create an account** link, instead of "Incorrect email or password". A wrong password still says "Incorrect email or password"; a disabled account says it is disabled.
- Log in says which field is wrong ("Enter a valid email address." / "Enter your password.").
- A pet or provider that no longer exists shows the page title, a Back button and "We couldn't find this. It may have been deleted, or the link is wrong." instead of "Pet PET-… not found".
- Listing no longer shows "Loading…" forever for a business that hasn't applied yet; it opens the application.
- A business phone number with fewer than 10 digits says "Enter a valid phone number with at least 10 digits", and the server now checks it too.
- Uploading a damaged PDF explains the file can't be opened, instead of "Something went wrong on our side".
- "Too many attempts" replaces Frappe's "You hit the rate limit…" wording.
- After proposing a time, the enquiry reply form is cleared.

#### Fixed (FEAT-018, 2026-12-13)
- Setting a pet's profile photo no longer fails with "A file with same name already exists" when another pet's profile photo has the same file name (common with iPhone uploads named `image.jpg`) (KI-041).

#### Changed (FEAT-018, 2026-12-13)
- The browser-tab icon (favicon) is now the teal paw, matching the logo and app icons (KI-040).

#### Added (FEAT-018, D-052)
- PyaarePets can be installed on a phone as an app (PWA): its own name and teal paw icon, opens on Home full screen, no browser bar. Android: Chrome's "Install app"; iPhone: Safari, Share, "Add to Home Screen". Needs the site on HTTPS (after hosting).
- The app's files are kept on the device so it opens faster; without internet a page shows "You're offline. Check your connection and try again." with a Try again button. Data is never kept offline.
- The browser bar colour (`theme-color`) is now the brand teal instead of orange.

#### Added (FEAT-016, founder request 2026-12-11, D-051)
- Email sign-up asks a Pet Parent for an optional mobile number and address (Address line 1, City, State, Pincode). Filled-in values are checked before the account is created.
- My profile: Mobile number can be added and changed; the address field is now "Address line 1".
- Google sign-up: the name is filled in from the Google account.

#### Fixed (FEAT-016, pet photos, 2026-12-11)
- Pet page: the empty coloured band at the top is gone. The page uses the standard top bar (name, species, back, menu); the profile photo sits beside the stats on desktop and above them on a phone, and is hidden when the pet has no photos.
- Photos: several photos can be picked at once (up to 10 per pet; extra ones are skipped with a message). The first photo of a pet becomes its profile photo, and the photo grid marks the profile photo.
- Deleting the profile photo now makes the oldest remaining photo the profile photo (server side), instead of leaving the pet with photos but no profile photo.
- Choosing a profile photo no longer creates a hidden copy of the file (Frappe re-attached the image to the `photo` field). Patch `set_missing_profile_photos` removes existing copies and gives every pet with photos a profile photo.

#### Added (FEAT-017, 2026-12-11)
- Desk dashboard "PyaarePets Admin" (`/app/dashboard-view/PyaarePets Admin`), System Managers only: Pet Parents signed up today and total, total pets and a Pets by Type chart, businesses joined today, awaiting review and total, help queries raised today and pending (status Open).

#### Changed (FEAT-016, founder review round 4, 2026-12-10)
- My profile: the Set/Change password card is removed; passwords are changed with Forgot password. The `profile.set_password` endpoint is removed.
- Help & support: the "Grievance officer … after legal review" line is removed.
- Home: no date or weekday under the greeting; quick action renamed "Add health record".
- Add pet / Edit pet: age is whole years only (no Months field).
- Health timeline: a filter for every record type (Allergy / Condition and Other were missing), and "Add health record" from a filtered view starts on that type.
- Every dropdown has the same centred chevron; the Preferred language field uses the shared dropdown.

- Pet profile (redesign approved 2026-12-10): large photo header, stats (weight, records, profile %), "Add health record" and "Share passport" on the pet, photo gallery, upcoming care with record icons, the latest three timeline entries with "See all".
- Pet photos: up to 10 per pet; one is the profile photo (the first one added, or "Set as profile"); the others stay private.
- Your pets: header band, Add pet opens in a sheet, each card shows the next reminder, what's missing, or "All care up to date".
- Home: pet avatars with Add pet; "Add health record" and "Share passport" ask "Which pet?" when there is more than one pet; Due soon; Find care card.
- Allergy / Condition records: "Diagnosed on" date and Ongoing/Resolved status, no next due date; the status shows on the timeline and on a shared passport.
- Reminders and timeline entries show an icon for their record type.
- Terms & Conditions page: contents sidebar (a "Jump to section" dropdown on phones), numbered section cards, reading time, print / save as PDF, back to top. The text is unchanged.

#### Fixed (FEAT-016)
- Deleting a user in Desk failed with "SAVEPOINT process_linked_doc does not exist" when they had a Pet Parent profile. Deleting a user now deletes their Pet Parent profile and all their pet data (D-049); businesses keep their enquiries, shown as "Deleted account".
- Forgot password / sign-up codes failed with "User Guest does not have doctype access … Email Template" when the "PyaarePets Verification Code" Email Template had been deleted or renamed in Desk. The built-in wording is now used and an Error Log entry tells the admin to run `bench migrate`.
- Error messages: the apps now show only the real error. Frappe's stray permission notes ("does not have doctype access …"), its internal permission wording and server faults (e.g. database errors) become a plain, general message.

#### Changed (FEAT-015, founder review round 2)
- **Log in:** Google, or email and password, with "Forgot password?" and "New here? Create an account". No email-code login.
- **Sign up:** Google, or email + 6-digit code, then "Almost done": I am a (Pet Parent / Pet-care business), Full name, Password, Terms. Google sign-ups get the same step without a password. No mobile number anywhere.
- **Forgot password:** enter your email, get a 6-digit code, set a new password, and you're logged in.
- **Home:** a soft teal header with today's date and "Good evening, <name>"; "Due soon" shows only when something is due.
- **Look and feel:** smaller corners and controls, no divider under page titles, required fields marked with a red *, Enquiries tabs fill the width.
- **Add pet:** "Pet name" is required; age in years and months instead of date of birth; optional weight (saved as the first weight record).
- **Pet profile:** Edit and Delete moved to a ⋯ menu; pets can no longer be archived. Deleting shows what goes with the pet (records, reminders, passport links, files) and removes it all; enquiries stay with providers as "Deleted pet" and open ones are cancelled.
- **Account:** profile header with pets, records and joined date; grouped links including Terms & privacy; Log out asks to confirm.
- **Businesses:** Pet Parent accounts no longer see "List your business"; businesses sign up with their own email.
- **Desk:** the Pet Parent form has a Connections tab with the parent's pets and enquiries.
- **Pets:** add a photo when adding a pet; tap the photo to upload a new one or remove it; "Profile N% complete" with a bar and "Add:" links; attach a file when adding a record (shown on the timeline); the separate Documents screen is gone.
- **Find care:** "Find pet care" with clearer wording, "N providers found", cards with area and categories, "From ₹X" and "Verified" (no date). Provider pages show the rate card and hours.
- **Businesses:** choose several categories; required documents follow them; no renewal date; listing has the rate card only (no Services section).
- **Profile and account:** no ID, mobile or sign-in methods on My profile (just change password); Account has a simple Log out (no sessions card).

#### Added (FEAT-015)
- **Welcome email** after sign-up, with different wording for pet parents ("Add your first pet") and businesses ("Start your application").
- **Branded emails:** the verification code and welcome emails share a teal PyaarePets layout. Their wording is in Desk → Email Template, so it can be changed on the site without an update; the company logo appears once it is set in Website Settings → App Logo.

#### Fixed (FEAT-015)
- Home hides "Due soon" when nothing is due; page headers have a divider line under them.
- Installing PyaarePets on a site without ERPNext let migrate fail with a confusing "Issue Type" error; ERPNext is now a declared required app, so Frappe installs it first.
- Uploaded pet photos and record files were stored but never attached to the pet or record; uploads now set the field.
- The password reset limit (10/hour) was not enforced by Frappe 16; reset codes now honour it.

#### Added
- **Sign-up for businesses:** choose "Pet Parent" or "Pet-care business" at sign-up; Pet Parents can still list a business later. One login for both.
- **Forgot / reset password** pages in the app, using Frappe's own reset email.
- **Breeds and services lists** (maintained in Desk) and a **rate card** for businesses: price per service and breed (or all breeds), shown to pet parents with a breed filter.
- **Design v3.1 screens and backend (FEAT-013):** onboarding with privacy consent; Home dashboard; pets (add, edit, archive, delete, photo); health timeline and add-record with reminders; documents; reminders (done, snooze, add); passport sharing with a QR code, expiry, view count and turning links off; a public read-only passport page; Find care with verified badges; provider details, enquiries and listing reports; enquiries and appointments; notifications; help & support; account preferences and "sign out everywhere"; provider application with evidence upload, verification status, dashboard, listing (services, prices, hours) and enquiry inbox.
- New DocTypes: Pet, Pet Health Record, Pet Reminder, Pet Passport Share, Service Category, Service Provider, Service Enquiry (+ child tables). New roles: Service Provider, Verifier. Pilot service categories and support Issue Types are created on install.
- Daily reminder job (in-app + email, no health details in emails).
- Design tokens (teal / amber, warm page, Figtree + Noto Sans Gujarati, dark theme) applied to the whole app.

#### Changed
- Pets, health records, reminders, documents, business details and enquiries now use Frappe's standard REST API; the custom methods they replace were removed.
- No more onboarding step or stored consent; the Terms checkbox is checked on the sign-up page only. "Mobile OTP" and "coming soon" texts removed.
- My profile now sits inside the app with the same navigation as every other page; businesses get their own tabs.
- Clearer messages when an email or mobile number is already registered (and as which account type).
- Address now includes **State** (Indian states and union territories, default Gujarat) on the Pet Parent profile and the business form.
- After sign-in, people land on Home (`/home`) instead of `/my-profile`; new accounts go through `/onboarding` first. The landing page's logged-in button is now "Open PyaarePets".

#### Fixed
- **Sign-in side panel:** "Launching first in Surat, Gujarat." was unreadable on the green panel; it is now light text.
- **Password reset limit:** Frappe allowed only 3 reset links per hour; now 10 (set on install and by a patch on existing sites).
- Lists could show data from before a change for up to 2 seconds (SWR dedupe); every successful update now refreshes cached data.
- Emails no longer say "Sent via ERPNext": the app turns on Frappe's System Settings > Disable Standard Email Footer on install and migrate; the sign-in email ends with "Sent via PyaarePets".
- When logged in, the home page shows **My profile** instead of Log in / Sign up, and `/sign-in` and `/signup` go straight to `/my-profile`. The home page's "Create free account" and "I already have an account" buttons are removed.
- Sign-in emails: one subject ("Your PyaarePets sign-in code"), resend after 5 minutes, and a clear error ("We can't send email right now. Please try again later.") plus an Error Log entry when the outgoing Email Account cannot be used. All non-field errors use one shared `ErrorAlert` component.
- Pet Parent login page is now at `/sign-in` (D-025). `/login` is Frappe's standard page again, so `/app` (Desk) login works for staff.
- **Login, signup and profile (FEAT-001)**. Not deployed anywhere.
  - Backend (Frappe app `pyaarepets` at the repo root):
    - Mobile + OTP signup and login, with OTPs held in the Frappe Redis cache.
    - `PyaarePets Profile` DocType and `Pet Parent` / `Service Provider` roles.
    - Profile APIs, plus password setup for Frappe's built-in email/password login.
    - Google login through Frappe Social Login Key.
  - Web (Next.js 15 in `web/`): home, `/login`, `/signup` and `/profile` pages, plus placeholder `/terms` and `/privacy`.
  - Tests: backend 34, web unit 29, browser e2e 12 steps.
- Root `.gitignore` (FND-003).
- Terms & Conditions page with the founder-supplied text (effective 29 November 2026). Signup now links to "Terms & Conditions".
- React component and page tests (Vitest + React Testing Library): 47 new tests. Web total: 93.
- Backend tests for install hooks, permission hooks, SMS modes, dev-only OTP, Google Social Login Key and password policy: 19 new tests. Backend total: 53.
- Mandatory testing and change-control rules in CLAUDE.md and AGENTS.md.

#### Changed (FEAT-009)
- **Pet Parent** DocType replaces "PyaarePets Profile". Pet Parents only; IDs like PP-2026-00001; linked to the Frappe User. A migration patch moves existing records.
- Signup and login are now **email + OTP**, sent through the site's Default Outgoing Email Account (e.g. Gmail). Signup asks for name and mobile number after the email is verified.
- Login page: Pet Parent / Service Provider switch (Service Provider "coming soon"); methods Email OTP, Mobile OTP ("coming soon"), Password, Google.
- Profile: shows the Pet Parent ID, verified email (read-only) and mobile verification status; language uses Frappe Language codes (en/hi/gu).
- Tests moved to Frappe 16's `IntegrationTestCase`. Backend 74 tests, web 96 tests.

#### Changed (FEAT-010)
- Pet Parent DocType re-exported by Frappe itself: Naming Series `PP-.YYYY.-`, `pet_parent.js`, auto-generated typed fields, Frappe 16 test template.
- OTP emails are queued and sent by a background job (Frappe standard), so mail-server problems no longer cause errors (KI-021).
- Frappe pre-commit and semgrep checks pass. Mandatory Frappe-standards rule added to CLAUDE.md / AGENTS.md.
- Repository aligned with Frappe 16 `bench new-app` conventions: pyproject template, full hooks.py, license.txt, editor/lint configs, pre-commit, GitHub CI and linter workflows. Python code formatted with Frappe's ruff rules.

#### Changed (FEAT-011)
- The website now runs **inside Frappe at pyaarepets.com**: React app in `frontend/` (generated with Doppio, uses `frappe-react-sdk`), served at `/`, `/login`, `/signup`, `/my-profile`, `/terms`, `/privacy`. Desk stays at `/app`. The Next.js `web/` folder and the Vercel plan are removed.
- The profile page moved from `/profile` to `/my-profile`, because Frappe core uses `/profile`.
- Clean-up following KISS/DRY/YAGNI: unused SMS code removed, test helpers shared, pages split into components.

#### Changed (FEAT-011b)
- React app reorganised into feature folders (`features/auth`, `features/profile`, `features/home`, `features/legal`); each feature has its own `api.ts`.
- SEO direction decided (D-023): public pages will be Frappe server-rendered pages.

#### Fixed
- Frappe Cloud rejected the repository because `pyproject.toml` was not at the app root. The Frappe app now lives at the repository root (D-012, KI-012).
- Documentation system: `README.md` (rewritten), `CLAUDE.md`, `AGENTS.md`, and `docs/00`–`docs/16`, plus a documentation implementation report. Task `DOC-001`.

#### Changed
- Recorded accepted stack decisions D-003 (Frappe), D-006 (ERPNext), D-007 (Next.js + TS), D-008 (React Native + Expo) and D-009 (shared API layer). Updated architecture, README and agent rules. Task `DOC-002`.

### [0.0.0] - 2026-11-29

#### Added
- Initial commit with a placeholder `README.md` (`d77a313`).

## 4. Pending Decisions

- Release cadence and first version number

## 5. Related Documents

[Development Progress](13_DEVELOPMENT_PROGRESS.md) · [Deployment Guide](12_DEPLOYMENT_GUIDE.md) · [Decision Log](15_DECISION_LOG.md)
