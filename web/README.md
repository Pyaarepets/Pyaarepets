# PyaarePets web (Next.js)

Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS 4 (decision D-007).

Pages: `/` (home), `/login` (mobile OTP, email & password, Google), `/signup` (mobile + OTP only), `/profile`, plus placeholder `/terms` and `/privacy` pages.

## How it talks to the backend

The browser only calls this app. `next.config.ts` rewrites `/api/method/*`, `/api/resource/*`, `/files/*` and `/private/files/*` to Frappe (`FRAPPE_URL`). Frappe's HttpOnly `sid` session cookie is therefore first-party, and no tokens live in JavaScript. See `docs/04_SYSTEM_ARCHITECTURE.md` and decision D-014.

## Commands

```bash
cp .env.example .env.local      # set FRAPPE_URL (it is read at build time)
npm install
npm run dev                     # http://localhost:3000
npm test                        # unit tests (vitest)
npm run typecheck && npm run lint
npm run build
npm run test:e2e                # needs a local Frappe dev site; see docs/11_TESTING_STRATEGY.md
```
