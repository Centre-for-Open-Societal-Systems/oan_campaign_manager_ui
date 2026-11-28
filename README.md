# OAN Campaigns UI

The Campaign Manager portal of the OAN Campaigns app. The backend is the Frappe app
`oan_campaigns` (its REST API under `/api/v1`); this repository is its web front end. The
screens follow the Figma file "Campaign Manager" (English and Amharic).

Status: **not released.** Every screen of the Figma design is built against the OAN Campaigns
API, in English and Amharic.

Next.js 16 (standalone server) with its own small server under `/api`, Tailwind v4,
`next-intl` (English, Amharic), lucide, Geist and Noto Sans Ethiopic.

## How it works

- **Sign-in.** Staff sign in through the registry IAM (cookie session), the same way as the
  other OAN staff consoles. `proxy.ts` checks every request: no session goes to the IAM
  login; a user without a campaign role gets the "no access" page.
- **Roles.** Keycloak client roles on the client `oan-campaigns-ui` (`CAMPAIGNS_CLIENT_ID`):
  Campaign Manager, Campaign Approver, Campaign Viewer; System Manager for Settings.
- **Calls to the backend.** The browser calls this portal's `/api/v1/...`; its server
  forwards to the OAN Campaigns API with the **signed-in user's own access token**, so the
  backend checks that person's roles again (maker, checker, viewer). Only the campaign
  paths are forwarded; cookies never leave this server; a state-changing call must come
  from this portal's own pages (Origin check).
- **API types.** `lib/api/schema.d.ts` is generated from the backend's spec,
  `openapi/openapi_v1.yaml` (copied from `oan_campaigns`). After copying a new spec, run
  `npm run api:types`. CI fails when the two differ.
- **Languages.** `messages/en.json` and `messages/am.json`, keyed as in the Figma file.
  Texts not yet translated are listed in `messages/am-pending.json` and show in English;
  a test keeps the three files in step. The language picked is kept in a cookie.

## Run locally

```bash
npm ci
cp .env.example .env.local     # then edit
npm run dev
```

For UI work without IAM or a backend, set `AUTH_ENABLED=false` and `CAMPAIGNS_API_MOCK=1`:
built-in sample answers are served. The sample mode is ignored in production builds.

Checks (what CI runs): `bash ci/validate.sh` (lint, typecheck, unit tests, the API-types
check, build). CI also builds the container image.

## Deploy

`Jenkinsfile`, the chart `helm/oan-campaigns-ui` and the values in `helm/environments/`; see
`docs/deploy.md` for what to fill in and set up first.

## Configuration

See `.env.example` for every variable and its meaning. Secrets: none. The portal holds no
service token; it forwards the user's own sign-in.

## Layout

| Path | What it is |
| --- | --- |
| `app/`, `proxy.ts` | Pages, auth routes, `/api/v1` forwarding, and the session and role gate |
| `components/shell/` | The frame from Figma: navigation, top bar, language switch |
| `server/` | Configuration, IAM session and login, the forwarder, sample answers |
| `lib/api/` | Generated API types and the typed client |
| `messages/`, `i18n/` | English and Amharic texts and the language setup |
| `openapi/` | The backend's spec, copied from `oan_campaigns` |
| `tests/` | Unit tests (Vitest) |
