# PyaarePets front-end (React)

React + TypeScript + Vite + Tailwind, generated with Doppio (`bench add-spa --framework react --typescript --tailwindcss`), using [`frappe-react-sdk`](https://github.com/The-Commit-Company/frappe-react-sdk).

**Served by Frappe** at the site's main URLs: `/`, `/login`, `/signup`, `/my-profile`, `/terms`, `/privacy` (see `website_route_rules` in `pyaarepets/hooks.py`). Frappe Desk stays at `/app`.

- `bench build` runs the app's root `package.json` → `yarn build` here, which writes `pyaarepets/public/frontend/` and `pyaarepets/www/frontend.html` (git-ignored; built on deploy).
- The app talks to Frappe only via the standard `/api/method/...` endpoints, through `frappe-react-sdk`.
- **Hosting it separately later:** build with `VITE_FRAPPE_URL=https://<frappe-site>` and serve the output from any static host (the Frappe site then needs CORS for that origin).

```bash
yarn install
yarn dev          # http://<site>:8080, proxies /api to the local bench (proxyOptions.ts)
yarn test         # Vitest + React Testing Library (Frappe faked with MSW)
yarn typecheck && yarn lint
yarn build        # what `bench build` runs
E2E_OTP_LOG=<frappe console log> yarn test:e2e   # browser test against a local Frappe dev site
```
