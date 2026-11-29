# 08 — API Documentation

| Field | Value |
|---|---|
| **Purpose** | Documents every API endpoint exposed by PyaarePets: Frappe REST resources and whitelisted methods |
| **Current status** | Active. Auth and profile endpoints implemented (FEAT-001). |
| **Last updated** | 2026-11-29 |
| **Dependencies** | [DocType Catalog](06_DOCTYPE_CATALOG.md), [Roles & Permissions](07_ROLES_AND_PERMISSIONS.md), [Security](10_SECURITY_GUIDELINES.md), D-009, D-011, D-013, D-014 |
| **Owner** | Lead Frappe Developer (TBD) |

---

## 1. Purpose

Web, mobile and integrations use this document to find endpoints without reading source code. Endpoints are client-agnostic (D-009).

## 2. Current Status

7 PyaarePets endpoints, plus 2 Frappe built-ins used by the clients. TypeScript wrappers live in `web/src/lib/api.ts`.

## 3. Conventions

- **Method API:** `/api/method/<dotted.path>`. The response body is `{"message": <return value>}`.
- **Errors:** Frappe error JSON with `exc_type` and `_server_messages`, where the latter is a JSON string of JSON-encoded `{message}` objects. HTTP status codes:
  - `417`: validation error.
  - `401`: authentication failed, e.g. a wrong OTP.
  - `403`: not permitted or not logged in.
  - `429`: rate limited.
- **Auth:** Frappe session cookie `sid`. Web clients reach Frappe through the Next.js same-origin proxy (D-014).
- **Guest endpoints** must be listed in D-013 and must be rate limited.
- Mobile numbers can be given in any common Indian format. They are returned as `+91XXXXXXXXXX`.

## 4. Endpoint Registry

| Endpoint | HTTP | Auth | Rate limit | Purpose | Status |
|---|---|---|---|---|---|
| `pyaarepets.api.auth.send_otp` | POST | Guest | 10 / 10 min / IP; plus 30 s cooldown and 5 / hour per number | Send OTP | Implemented |
| `pyaarepets.api.auth.verify_otp` | POST | Guest | 20 / 10 min / IP; 5 wrong attempts per OTP | Verify OTP; log in or start signup | Implemented |
| `pyaarepets.api.auth.complete_signup` | POST | Guest + signup token | 10 / 10 min / IP | Create account, log in | Implemented |
| `pyaarepets.api.auth.get_social_login_providers` | GET | Guest | 60 / 10 min / IP | Google authorize URL(s) | Implemented |
| `pyaarepets.api.profile.get_my_profile` | GET | Logged in | — | Read own profile | Implemented |
| `pyaarepets.api.profile.update_my_profile` | POST/PUT | Logged in | — | Update own profile; set login email | Implemented |
| `pyaarepets.api.profile.set_password` | POST | Logged in | 10 / 10 min / IP | Set or change password | Implemented |
| `login` (Frappe) | POST | Guest | Frappe default | Email + password login (`usr`, `pwd`) | Built-in |
| `logout` (Frappe) | POST | Any | — | End session | Built-in |
| `frappe.integrations.oauth2_logins.login_via_google` (Frappe) | GET | Guest | — | Google OAuth callback | Built-in |

## 5. Endpoint Details

### POST `pyaarepets.api.auth.send_otp`
- **Params:** `mobile_no` (string)
- **Response:** `{"sent": true, "mobile_no": "+919876543210", "expires_in": 300, "resend_after": 30}`. The OTP is **never** returned.
- **Errors:** 417 invalid number; 429 cooldown or hourly limit; 417 "OTP service is temporarily unavailable" if no SMS provider is configured outside developer mode.
- **Note:** the response is the same whether or not an account exists, so this endpoint can't be used to discover registered numbers.

### POST `pyaarepets.api.auth.verify_otp`
- **Params:** `mobile_no`, `otp` (6 digits)
- **Response (existing account):** `{"status": "logged_in", "user": "<user id>"}`, plus a `Set-Cookie: sid=…` header.
- **Response (new number):** `{"status": "signup_required", "signup_token": "…", "expires_in": 600, "mobile_no": "+91…"}`
- **Errors:** 401 incorrect or expired OTP (single-use; invalidated after 5 wrong attempts); 401 disabled account.

### POST `pyaarepets.api.auth.complete_signup`
- **Params:**
  - `signup_token` (from `verify_otp`)
  - `full_name` (2–80 chars)
  - `account_type` (`Pet Parent` or `Service Provider`)
  - `email` (optional)
  - `accept_terms` (`1`)
- **Response:** `{"status": "logged_in", "user": "<user id>"}` + session cookie. The token is consumed only on success.
- **Errors:** 401 expired or invalid token; 417 validation (name, account type, email format, email taken, number already registered).

### GET `pyaarepets.api.auth.get_social_login_providers`
- **Params:** `redirect_to` (relative path only; anything else falls back to `/profile`)
- **Response:** `[{"name": "google", "label": "Google", "auth_url": "https://accounts.google.com/…"}]`, or `[]` if none are configured.

### GET `pyaarepets.api.profile.get_my_profile`
- **Response:**
  ```json
  {"account_type": "Pet Parent", "full_name": "Asha Patel", "mobile_no": "+919876543210",
   "email": null, "city": "Surat", "address": null, "pincode": null,
   "preferred_language": "English", "profile_image": null, "has_password": false,
   "login_methods": {"mobile_otp": true, "email_password": false, "google": false}}
  ```
- **Errors:** 403 if not logged in.

### POST `pyaarepets.api.profile.update_my_profile`
- **Params (all optional):** `full_name`, `city`, `address`, `pincode`, `preferred_language`, `email`
- **Behaviour:** setting `email` renames the Frappe User to that email, enabling password and Google login, and re-issues the session cookie. An email can't be removed once set.
- **Response:** same as `get_my_profile`.
- **Errors:** 403 not logged in; 417 validation or email taken.

### POST `pyaarepets.api.profile.set_password`
- **Params:** `new_password` (≥ 8 chars; Frappe password policy applies if enabled), `current_password` (required if a password already exists)
- **Errors:** 417 no email on the account yet, or too short; 401 wrong current password.

## 6. External APIs Consumed

| Service | Purpose | Status |
|---|---|---|
| Google OAuth (via Frappe Social Login Key) | Google login | Supported; needs admin configuration (FEAT-003) |
| SMS gateway | OTP delivery | Not chosen (D-015) |
| Supabase | TBD (D-004) | Pending |

## 7. Pending Decisions

- Mobile app auth transport (session cookie vs Frappe OAuth bearer token), when Expo work starts
- API versioning strategy

## 8. Related Documents

[DocType Catalog](06_DOCTYPE_CATALOG.md) · [Security](10_SECURITY_GUIDELINES.md) · [System Architecture](04_SYSTEM_ARCHITECTURE.md)
