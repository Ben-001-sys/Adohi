# Adohi frontend integration

The user-facing app is Next.js. It talks only to the Adohi API. NestJS, content storage, and sign-in stay behind that API.

```text
Next.js  (Adohi UI)
   │
   │  same-origin  /api/v1  +  /auth/*
   ▼
Adohi API
   │
   ▼
NestJS Platform Core
   ├── Capture, Organize, Plan, Decide, Remember, Share
   └── ContentService
            │
            ▼
         Content
```

```text
Next.js
   │
   ▼
Sign in
   │
   ▼
Keycloak
   │
   ▼
NestJS Principal + session
   │
   ▼
Next.js HttpOnly session (BFF)
```

## API base URL

The browser calls **same-origin** `/api/v1/*`. Next.js route handlers proxy to Platform Core.

| Environment | Core URL |
| --- | --- |
| Local | `ADOHI_CORE_URL=http://127.0.0.1:3020` |
| Production | `https://core.adohi.benuel.dedyn.io` |

Do not put Core, content, or identity secrets in `NEXT_PUBLIC_*`.

## Authentication flow

1. User opens `/login` (or is sent there from a protected route with `?next=`).
2. Next.js `/auth/login` redirects to Core `GET /auth/keycloak?returnTo=…`.
3. Keycloak authenticates.
4. Core callback sets `adohi_core_session` on the Core host and issues a one-time handoff.
5. Browser returns to Next.js `/auth/callback?handoff=`.
6. The BFF exchanges `POST /auth/session/handoff` and stores `adohi_session` (HttpOnly, SameSite=Lax) on the app host. The JSON body includes `{ continue: { path, intent } }` from the handoff row. Query `next` is not trusted after Keycloak.
7. Later API calls forward that value as Core’s session cookie. The browser never holds identity tokens.

Guest conversion: see [`guest-account-conversion.md`](./guest-account-conversion.md). `/auth/login?next=` still carries a same-origin path into OIDC `returnTo`. Core copies that path onto the one-time handoff so destination and intent survive registration.

Logout: Next.js clears `adohi_session` and redirects to Core `/auth/logout?returnTo=…`.

Local development can enable `POST /auth/dev` when `ADOHI_ALLOW_DEV_AUTH=true` and Core `AUTH_MODE=dev`. That still creates a Core session and Principal. It is not a second identity system.

## Session strategy

| Cookie | Host | Purpose |
| --- | --- | --- |
| `adohi_session` | Next.js | Signed Core session value, HttpOnly |
| `adohi_space` | Next.js | Last Space id for `X-Adohi-Space-Id` |
| `adohi_core_session` | Core | Authoritative session (never read by frontend JS) |

## Context loading

After sign-in the app loads `GET /api/v1/me/context`.

That response is the source for Principal, accounts, Spaces, active Space, role, capabilities, and entitlements.

`PUT /api/v1/me/context` switches Space. The UI then reloads Space-scoped queries. Query identity always includes the Space id.

Account (who you are) and Space (where you are working) stay separate.

## API client

`src/services/api/client.ts` is the only browser HTTP client for Adohi.

Pages do not call `fetch` against Core or content hosts.

Domain repositories in `src/repositories/` wrap that client.

## Content

```text
Next.js → contentRepository → /api/v1/content → NestJS ContentService → content engine
```

Responses are Adohi-shaped (`id`, `type`, `title`, `state`, `space`, `capabilities`). Payload document ids are not shown. The current content API does not return block bodies; the UI renders title, state, and an honest empty body until that contract grows. Create and publish require Core `PAYLOAD_API_URL` and `PAYLOAD_SERVICE_TOKEN`. Without them the API returns a clear unavailable state — the UI does not invent a local CMS.

## Caching

There is no global unscoped cache. Workspace data is held per active Space and replaced on Space switch. Public marketing routes do not reuse private Space data.

## Error handling

`AdohiApiError` maps status codes to human copy:

| Status | User copy |
| --- | --- |
| 401 | Your session has expired. Sign in again. |
| 403 | You don't have access to this Space. |
| 404 | This item is no longer available. |
| 409 | This changed while you were editing. |
| 5xx | Adohi is temporarily unavailable. |

Raw provider errors are not shown.

## Offline state

Safe local work (save, notes, lists) can queue when `navigator.onLine` is false. The UI says **Saved on this device · will sync when online**. Publishing, sharing authorization, and purchases never claim success offline.

## Mock / fixture boundary

| Mode | How | What it powers |
| --- | --- | --- |
| `live` (default) | `NEXT_PUBLIC_ADOHI_DATA_MODE` unset or `live` | Authenticated app against NestJS |
| `fixtures` | `NEXT_PUBLIC_ADOHI_DATA_MODE=fixtures` | Playwright visual QA and the original foundation screens |

Fixtures stay in `src/fixtures/` and `src/adapters/mock/`. They must not silently power a signed-in production session.

## Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `ADOHI_CORE_URL` | Next.js server | Core origin for the BFF |
| `FRONTEND_PUBLIC_URL` | Next.js + Core | Allowlisted returnTo origin |
| `NEXT_PUBLIC_ADOHI_DATA_MODE` | Next.js | `live` or `fixtures` |
| `NEXT_PUBLIC_ADOHI_DEV_AUTH` | Next.js | Show local sign-in on `/login` |
| `ADOHI_ALLOW_DEV_AUTH` | Next.js server | Permit `POST /auth/dev` |
| `CORE_PUBLIC_URL` | Core | Redirects and cookie Secure |
| `KEYCLOAK_*` | Core only | Identity client |

## Hosts

| Surface | URL |
| --- | --- |
| Adohi UI (local) | `http://127.0.0.1:3010` |
| Adohi API | `https://core.adohi.benuel.dedyn.io` |
