# 08 — API Documentation

| Field | Value |
|---|---|
| **Purpose** | Documents every API endpoint exposed by PyaarePets: Frappe REST resources and whitelisted methods |
| **Current status** | Active. Pet Parent auth (email OTP) and profile endpoints implemented (FEAT-009). |
| **Last updated** | 2026-12-02 |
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
| `pyaarepets.api.auth.send_otp` | POST | Guest | 10 / 10 min / IP; 30 s cooldown and 5 / hour per email | Email a 6-digit code (signup or login) |
| `pyaarepets.api.auth.verify_otp` | POST | Guest | 20 / 10 min / IP; 5 wrong attempts per code | Log in, or start signup |
| `pyaarepets.api.auth.complete_signup` | POST | Guest + signup token | 10 / 10 min / IP | Create User + Pet Parent, log in |
| `pyaarepets.api.auth.get_social_login_providers` | GET | Guest | 60 / 10 min / IP | Google authorize URL(s) |
| `pyaarepets.api.profile.get_my_profile` | GET | Logged-in Pet Parent | — | Read own Pet Parent record |
| `pyaarepets.api.profile.update_my_profile` | POST/PUT | Logged-in Pet Parent | — | Update own editable fields |
| `pyaarepets.api.profile.set_password` | POST | Logged-in Pet Parent | 10 / 10 min / IP | Set or change the password on the Frappe User |
| `login` (Frappe) | POST | Guest | Frappe default | Email + password login (`usr`, `pwd`) |
| `logout` (Frappe) | POST | Any | — | End session |
| `frappe.integrations.oauth2_logins.login_via_google` (Frappe) | GET | Guest | — | Google OAuth callback |

## 5. Endpoint Details

### POST `pyaarepets.api.auth.send_otp`
- **Params:** `email`; `purpose` = `signup` or `login` (default `login`)
- **signup:** refused (417) if any User already has this email.
- **login:** refused (404) if no Pet Parent has this email. Disabled accounts get 401.
- **Delivery:** `frappe.sendmail` queues the email (Email Queue) for the site's **Default Outgoing Email Account** (e.g. Gmail). A background job on the `short` queue sends it within seconds. SMTP errors never fail the request: Frappe marks the email "Not Sent" and retries. The message body is redacted from Email Queue after sending. In developer mode the code is also printed to the server console.
- **Response:** `{"sent": true, "email": "asha@example.com", "purpose": "signup", "expires_in": 300, "resend_after": 30}`. The code is **never** returned.
- **Errors:** 417 invalid email or purpose; 429 cooldown or hourly limit; 417 "We could not send the verification email right now" if no outgoing account exists outside developer mode.

### POST `pyaarepets.api.auth.verify_otp`
- **Params:** `email`, `otp` (6 digits)
- **login code:** `{"status": "logged_in", "user": "<email>"}` plus a `Set-Cookie: sid=…` header.
- **signup code:** `{"status": "signup_required", "signup_token": "…", "expires_in": 600, "email": "…"}`
- **Errors:** 401 incorrect or expired code. Codes are single-use, invalidated after 5 wrong attempts, and bound to their purpose (a signup code can't be used to log in).

### POST `pyaarepets.api.auth.complete_signup`
- **Params:**
  - `signup_token`
  - `full_name` (2–80 chars)
  - `mobile_no` (Indian mobile; stored as not verified)
  - `accept_terms` (`1`)
- **Response:** `{"status": "logged_in", "user": "<email>"}` + session cookie. The token is consumed only on success.
- **Errors:** 401 expired or invalid token; 417 validation (name, mobile, mobile already used, email taken meanwhile).

### GET `pyaarepets.api.auth.get_social_login_providers`
- **Params:** `redirect_to` (relative path only; otherwise `/profile`)
- **Response:** `[{"name": "google", "label": "Google", "auth_url": "https://accounts.google.com/…"}]` or `[]`.

### GET `pyaarepets.api.profile.get_my_profile`
- **Response:**
  ```json
  {"name": "PP-2026-00001", "full_name": "Asha Patel", "email": "asha@example.com",
   "email_verified": true, "mobile_no": "+919876543210", "mobile_verified": false,
   "preferred_language": "en", "address": null, "city": "Surat", "pincode": null,
   "profile_image": null, "has_password": false,
   "login_methods": {"email_otp": true, "email_password": false, "google": true, "mobile_otp": false}}
  ```
- **Errors:** 403 not logged in; 404 logged-in user is not a Pet Parent.

### POST `pyaarepets.api.profile.update_my_profile`
- **Params (all optional):** `full_name`, `mobile_no`, `preferred_language` (Language code, e.g. `en`/`hi`/`gu`), `address`, `city`, `pincode`
- **Email cannot be changed** (it is the verified login). Changing `mobile_no` resets `mobile_verified` to false.
- **Errors:** 403; 417 validation or mobile already used.

### POST `pyaarepets.api.profile.set_password`
- **Params:** `new_password` (≥ 8 chars; Frappe password policy applies if enabled), `current_password` (required if a password already exists)
- Stored on the standard Frappe **User**; afterwards Frappe's `/api/method/login` works with the email + password.
- **Errors:** 417 too short or weak; 401 wrong current password.

### FEAT-013 endpoints (design v3.1)

All require a logged-in user unless marked **guest**. Every read uses `frappe.get_list` / `check_permission`, so the permission hooks decide what is visible.

| Module | Method | Purpose |
|---|---|---|
| `pyaarepets.api.profile` | `complete_onboarding` (POST) | PP-01: name, city (Surat), both required consents, optional marketing |
| | `update_my_profile` (POST) | Now also `marketing_consent`, `notify_reminders`, `notify_enquiries` |
| | `sign_out_everywhere` (POST) | Ends the user's other sessions (Frappe `clear_sessions`) |
| `pyaarepets.api.pets` | `get_home` (GET) | PP-02: pets with completeness, due reminders, enquiry update, unread count |
| | `list_pets`, `get_pet` (GET); `save_pet`, `set_pet_status`, `delete_pet` (POST) | PP-03/04 |
| | `list_records` (GET); `add_record` (POST, `remind` creates a reminder); `delete_record` (POST) | PP-05/06 |
| | `list_documents` (GET); `delete_document` (POST) | PP-07. Upload with Frappe's standard `upload_file` (doctype Pet, private) |
| | `list_reminders` (GET); `save_reminder`, `set_reminder_status` (Done / Upcoming / Snoozed by 1, 3 or 7 days), `delete_reminder` (POST) | PP-08 |
| `pyaarepets.api.passport` | `get_passport` (GET); `create_passport_link` (POST: `expiry` 24h/7d/30d/never + share switches); `revoke_passport_link` (POST) | PP-09/10. Returns the link URL and a QR SVG (pyqrcode) |
| | `get_public_passport` (GET, **guest**, 30/min) | PUB-07. Lookup by token hash; unknown, revoked and expired links all return `{"available": false}` |
| `pyaarepets.api.care` | `list_categories`, `search_providers` (category, area), `get_provider` (GET, **guest**) | PP-11/12. Approved providers only |
| | `send_enquiry` (POST, 20/h); `list_my_enquiries` (GET); `update_my_enquiry` (POST: confirm / cancel) | PP-13 to PP-15 |
| `pyaarepets.api.provider` | `get_my_business` (GET); `save_business`, `save_services`, `save_hours`, `attach_evidence`, `submit_application` (POST) | PR-01 to PR-08 |
| | `list_business_enquiries` (GET); `update_business_enquiry` (POST: reply / propose / decline / complete / no_show); `set_internal_note` (POST) | PR-09/10. The provider sees only what the parent shared |
| `pyaarepets.api.support` | `create_case`, `report_listing` (POST, 10/h); `list_my_cases` (GET) | PP-18 and "Report this listing", stored as ERPNext Issues |
| Frappe standard | `frappe.desk.doctype.notification_log.notification_log.get_notification_logs` / `mark_all_as_read` / `mark_as_read` | PP-17 notifications (each has a `link` to the page it opens) |
| Desk only | `Service Provider.record_decision` (doc method) | AD-05 verifier decisions with reason |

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
