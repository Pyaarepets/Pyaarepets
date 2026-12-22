# 08 — API Documentation

| Field | Value |
|---|---|
| **Purpose** | Documents every API endpoint exposed by PyaarePets: Frappe REST resources and whitelisted methods |
| **Current status** | Active. Pet Parent auth (email OTP) and profile endpoints implemented (FEAT-009). |
| **Last updated** | 2026-12-22 |
| **Dependencies** | [DocType Catalog](06_DOCTYPE_CATALOG.md), [Roles & Permissions](07_ROLES_AND_PERMISSIONS.md), [Security](10_SECURITY_GUIDELINES.md), D-009, D-013, D-020, D-022 |
| **Owner** | Lead Frappe Developer (TBD) |

---

## 1. Purpose

Web, mobile and integrations use this document to find endpoints without reading source code. Endpoints are client-agnostic (D-009).

## 2. Current Status

7 PyaarePets endpoints, plus Frappe built-ins. React hooks (via `frappe-react-sdk`) live in each feature's `api.ts`: `frontend/src/features/auth/api.ts` and `frontend/src/features/profile/api.ts`. **Mobile-number OTP login is "coming soon"** (no endpoint yet).

## 3. Conventions

- **Method API:** `/api/method/<dotted.path>`. The response body is `{"message": <return value>}`.
- **Errors:** Frappe error JSON (`exc_type`, `_server_messages`). HTTP status codes:
  - `417`: validation error.
  - `401`: authentication failed.
  - `403`: not permitted or not logged in.
  - `404`: not found, e.g. no Pet Parent account for this email.
  - `429`: rate limited.
- **Auth:** Frappe session cookie `sid`. The React app is served by Frappe itself (D-022), so it is same-origin and sends Frappe's CSRF token (`window.csrf_token`) via `frappe-react-sdk`.
- **Guest endpoints** are listed in D-013 and are rate limited.

## 4. Endpoint Registry

| Endpoint | HTTP | Auth | Rate limit | Purpose |
|---|---|---|---|---|
| `pyaarepets.api.auth.send_otp` | POST | Guest | 10 / 10 min / IP; 30 s cooldown and 5 / hour per email | Email a 6-digit code (signup or password reset) |
| `pyaarepets.api.auth.verify_otp` | POST | Guest | 20 / 10 min / IP; 5 wrong attempts per code | Start signup, or allow a password reset |
| `pyaarepets.api.auth.complete_signup` | POST | Guest + signup token | 10 / 10 min / IP | Create the User (with password) and account, log in |
| `pyaarepets.api.auth.get_social_login_providers` | GET | Guest | 60 / 10 min / IP | Google authorize URL(s) |
| `pyaarepets.api.auth.account_exists` | POST | Guest | 20 / 10 min / IP | After a failed login: does an account use this email? |
| `pyaarepets.api.profile.get_my_profile` | GET | Logged-in Pet Parent | — | Read own Pet Parent record |
| `pyaarepets.api.profile.update_my_profile` | POST/PUT | Logged-in Pet Parent | — | Update own editable fields |
| `login` (Frappe) | POST | Guest | Frappe default | Email + password login (`usr`, `pwd`) |
| `logout` (Frappe) | POST | Any | — | End session |
| `frappe.integrations.oauth2_logins.login_via_google` (overridden by `pyaarepets.api.auth.login_via_google`) | GET | Guest | — | Google OAuth callback (same redirect URI). Runs Frappe's Google login; on any failure redirects to `/sign-in?google=<reason>`: `cancelled`, `expired` (unknown/used state, e.g. a refresh), `disabled`, `signup_off`, `failed` (Google refused the code; logged in Error Log) |

## 5. Endpoint Details

### POST `pyaarepets.api.auth.send_otp`
- **Params:** `email`; `purpose` = `signup` (default) or `reset`
- **signup:** refused (417) if any User already has this email.
- **reset:** refused (404) if no account has this email; disabled accounts get 401. Limited to System Settings' password reset limit (10/hour) per email.
- **Delivery:** `frappe.sendmail` queues the email (Email Queue) for the site's **Default Outgoing Email Account** (e.g. Gmail). A background job on the `short` queue sends it within seconds. SMTP errors never fail the request: Frappe marks the email "Not Sent" and retries. The message body is redacted from Email Queue after sending. In developer mode the code is also printed to the server console.
- **Response:** `{"sent": true, "email": "asha@example.com", "purpose": "signup", "expires_in": 300, "resend_after": 30}`. The code is **never** returned.
- **Errors:** 417 invalid email or purpose; 429 cooldown or hourly limit; 417 "We could not send the verification email right now" if no outgoing account exists outside developer mode.

### POST `pyaarepets.api.auth.verify_otp`
- **Params:** `email`, `otp` (6 digits)
- **reset code:** `{"status": "reset_allowed", "reset_key": "…"}`: Frappe's own reset key; the app then calls `frappe.core.doctype.user.user.update_password(key, new_password, logout_all_sessions=1)`, which sets the password and logs in.
- **signup code:** `{"status": "signup_required", "signup_token": "…", "expires_in": 600, "email": "…"}`
- **Errors:** 401 incorrect or expired code. Codes are single-use, invalidated after 5 wrong attempts, and bound to their purpose (a signup code can't reset a password).

### POST `pyaarepets.api.auth.complete_signup`
- **Params:**
  - `signup_token`
  - `full_name` (2–80 chars)
  - `password` (at least 8 characters, plus Frappe's password policy when enabled)
  - `account_type` (`Pet Parent` or `Service Provider`)
  - optional, Pet Parent only (ignored for a business): `mobile_no` (Indian mobile, stored as `+91XXXXXXXXXX`, must be unused), `address` (line 1, max 500), `city`, `state`, `pincode` (6 digits). Checked before the User is created, so a bad value creates nothing (D-051).
- **Response:** `{"status": "logged_in", "user": "<email>"}` + session cookie. The token is consumed only on success.
- **Errors:** 401 expired or invalid token; 417 validation (name, password, email taken meanwhile, mobile invalid or already registered, pincode).

### POST `pyaarepets.api.auth.account_exists`
- **Params:** `email`
- **Response:** `{"exists": true}` or `{"exists": false}`. Invalid email → 417 "Enter a valid email address."
- Called by the login form only after Frappe's login answers 401 "Invalid login credentials", to show "No account found" instead of "Incorrect email or password" (KI-017 trade-off).

### GET `pyaarepets.api.auth.get_social_login_providers`
- **Params:** `redirect_to` (relative path only; otherwise `/profile`)
- **Response:** `[{"name": "google", "label": "Google", "auth_url": "https://accounts.google.com/…"}]` or `[]`.

### GET `pyaarepets.api.profile.get_my_profile`
- **Response:**
  ```json
  {"name": "PP-2026-00001", "full_name": "Asha Patel", "email": "asha@example.com",
   "email_verified": true,    "preferred_language": "en", "mobile_no": null, "address": null, "city": "Surat", "pincode": null,
   "profile_image": null,
   "login_methods": {"email_otp": true, "email_password": false, "google": true, "mobile_otp": false}}
  ```
- **Errors:** 403 not logged in; 404 logged-in user is not a Pet Parent.

### POST `pyaarepets.api.profile.update_my_profile`
- **Params (all optional):** `full_name`, `preferred_language` (Language code, e.g. `en`/`hi`/`gu`), `mobile_no` (unverified; changing it resets `mobile_verified`), `address`, `city`, `state`, `pincode`. An empty string clears a field.
- **Email cannot be changed** (it is the verified login).
- **Errors:** 403; 417 validation.

Passwords are set at sign-up and changed only through Forgot password (emailed code, then Frappe's reset key and `update_password`). There is no change-password endpoint (removed 2026-12-10, founder request).

**Errors in the apps:** only the thrown message (`raise_exception: 1` in `_server_messages`) is shown. Frappe's internal permission text and any 5xx become a general message (`frontend/src/lib/errors.ts`).

### POST `pyaarepets.api.profile.request_account_deletion`

Logged-in Website Users only. `confirm` must be `DELETE`. Files a Personal Data Deletion Request (or reuses an open one), notifies System Managers, disables the User and ends their sessions. Errors: "Type DELETE to confirm."; staff → "Staff accounts are closed by an administrator in Desk."; email failure → "We couldn't send the confirmation email…" (nothing changes). Returns `{"ok": true}`.

### REST first (FEAT-014)

Plain reads and writes use Frappe's standard REST API, `/api/resource/<DocType>` (through frappe-react-sdk), with the permission hooks narrowing every query to the user's own records:
Pet, Pet Health Record (with `remind_on_due`), Pet Reminder, File (pet documents), Breed, Service, Service Provider (details, services, rate card, hours, evidence), Service Enquiry (create, list, internal note), Chat (list, one chat), Chat Message (list newest first, send text or photo). Uploads use Frappe's `upload_file`.

Custom methods remain only for actions REST can't express:

| Module | Method | Purpose |
|---|---|---|
| `pyaarepets.api.auth` | `send_otp`, `verify_otp`, `complete_signup` (`account_type`: Pet Parent / Service Provider), `get_social_login_providers` (guest) | Sign-up and code-based password reset for both account types (login itself is Frappe's `login` or Google) |
| Frappe standard | `frappe.core.doctype.user.user.reset_password` / `update_password` | Forgot and reset password (React pages `/forgot-password`, `/update-password`) |
| `pyaarepets.api.profile` | `get_account` (includes `needs_setup` for new Google users), `complete_setup(full_name, account_type)`, `get_my_profile` (also `pets`, `records`, `joined` for the Account page), `update_my_profile` | Account type for the app shell; profile combines User + Pet Parent |
| `pyaarepets.api.pets` | `get_home` (GET), `get_delete_summary(pet)` (GET, needs delete permission on the pet), `set_profile_photo(pet, file)` (POST, needs write permission on the pet; the file must be attached to that pet) | Home dashboard in one request (reminders carry `record_type` from their health record); counts of health records, reminders, passport links, files and enquiries that go with a pet before it is deleted; makes one of the pet's photos public and its profile photo. Pet photos are listed, uploaded and deleted through Frappe's standard REST `File` and `upload_file`; reminders read `health_record.record_type as record_type` through REST |
| `pyaarepets.api.passport` | `get_passport`, `create_passport_link`, `revoke_passport_link`, `get_public_passport` (guest, 30/min) | Share links, QR SVG, public view |
| `pyaarepets.api.care` | `count_providers` (guest, GET, 120/min: `total` and `categories` with `name` and `count`; nothing that identifies a business, D-065); `list_categories`, `search_providers`, `get_provider` (GET, login required; visitors get 403) | Approved providers only; search takes optional `category`, `area` and `query` (business name contains, max 100 characters) and returns `categories` and `price_from` (lowest rate) in three queries and matches any category; detail includes the rate card, hours and `verified_on` (the badge's "since <month>"; the approval note is never returned) |
| | `update_enquiry` (POST) | Status actions for both sides (reply, propose, decline, complete, no_show, confirm, cancel) |
| `pyaarepets.api.provider` | `submit_application`, `list_business_enquiries`, `get_business_dashboard` (GET), `get_business_report` (GET: `from_date`, `to_date`, optional `status`, `service`, `species`, `breed`) | Submit for review; dashboard numbers (today, this month vs last month, top services, next 30 days); report for a period (summary, by month/service/breed, rows, filter options), only for the signed-in business; inbox with only the details the parent shared (enquiries for a deleted pet show "Deleted pet" and no pet details). `enable_business` was removed: Pet Parents can't list a business (D-045) |
| `pyaarepets.api.chat` | `start_chat` (POST, Pet Parent: returns the chat with a provider, creating it the first time), `mark_chat_read` (POST, participant: clears their unread count), `report_chat` (POST, participant: `chat`, `reason`, optional `note` up to 1000 characters; blocks the chat for both sides and notifies all System Managers in the bell) | Read ticks: `mark_chat_read` publishes `chat_read` (`{chat, reader, read_on}`) to the other participant. Phone alerts (Web Push): the browser saves its subscription with a REST insert on Push Subscription (`endpoint`, `p256dh`, `auth`); the public VAPID key comes in the served page's boot data (`window.push_key`); each new message is pushed to the receiver's browsers by a background job (`services.push`), and the service worker (`/sw.js`) shows it only when no PyaarePets window is visible | Messages themselves are REST inserts on Chat Message. New messages are pushed to both participants with `frappe.publish_realtime("chat_message", …, user=…)`; the web app listens on Frappe's socket.io (namespace = site name) |
| `pyaarepets.api.support` | `create_case`, `report_listing`, `list_my_cases` | ERPNext Issues, created with the user's own permissions. One case is read over REST (`GET /api/resource/Issue/<name>`, own cases only). An `Issue` doc event (`services/support.notify_raiser`) notifies the user when the request arrives and when it is resolved or closed (case number only; link `/help/cases/<name>`) |
| Frappe standard | Notification Log `get_notification_logs` / `mark_all_as_read` / `mark_as_read` | Notifications |
| Desk | `Service Provider.record_decision` | Verifier decisions with a reason |

Removed in FEAT-014 (replaced by REST): `pets.list_pets/get_pet/save_pet/set_pet_status/delete_pet/list_records/add_record/delete_record/list_documents/delete_document/list_reminders/save_reminder/set_reminder_status/delete_reminder`, `care.send_enquiry/list_my_enquiries/update_my_enquiry`, `provider.get_my_business/save_business/save_services/save_hours/attach_evidence/update_business_enquiry/set_internal_note`, `profile.complete_onboarding`.

## 6. External Services

| Service | Purpose | Status |
|---|---|---|
| Default Outgoing Email Account (Gmail, configured by the founder) | OTP emails | Implemented; delivery path verified with a local test mail server |
| Google OAuth (Frappe Social Login Key) | Google login | Supported; needs admin configuration (FEAT-003) |
| SMS gateway | Mobile OTP ("coming soon") | Not chosen (D-015) |

## 7. Pending Decisions

- Mobile-OTP login API (when the SMS gateway is chosen)
- Mobile app auth transport (session cookie vs Frappe OAuth bearer token)

## 8. Related Documents

[DocType Catalog](06_DOCTYPE_CATALOG.md) · [Security](10_SECURITY_GUIDELINES.md) · [System Architecture](04_SYSTEM_ARCHITECTURE.md)
