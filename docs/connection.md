# How the pieces connect

The Next.js app never talks to Vendure or Payload. It talks only to NestJS Platform Core. Core uses **adapters** so commerce and CMS stay swappable.

```text
Browser
  → Next.js  /api/v1  (BFF)
      → NestJS  /api/v1
           ├── VendureAdapter   → Vendure GraphQL
           └── PayloadContentProvider → Payload REST
```

---

## Adapters (NestJS → Vendure / Payload)

Core does not import Vendure or Payload as libraries. Each engine is a **provider** behind a token.

| Token | Interface | Live adapter | Fallback |
| --- | --- | --- | --- |
| `COMMERCE_PROVIDER` | `CommerceProvider` | `VendureAdapter` | In-memory (tests) or `UnconfiguredCommerceProvider` |
| `CONTENT_PROVIDER` | `ContentProvider` | `PayloadContentProvider` | In-memory (tests) or `UnconfiguredContentProvider` |

Factory wiring:

- Commerce: `platform-core/src/commerce/commerce.module.ts` — if Shop URL, Admin URL, and superadmin credentials are set, inject `VendureAdapter`.
- Content: `platform-core/src/content/content.module.ts` — if `PAYLOAD_API_URL` and `PAYLOAD_SERVICE_TOKEN` are set, inject `PayloadContentProvider`.

`CommerceService` / `ContentService` call the interface only. They map Adohi DTOs and store `external_references` (Adohi UUID ↔ engine id). They never query Vendure or Payload Postgres.

---

## NestJS ↔ Vendure

**Protocol:** HTTP `POST` JSON GraphQL (`fetch` in `vendure/graphql-client.ts`).

| API | Env | Auth |
| --- | --- | --- |
| Shop `/shop-api` | `VENDURE_SHOP_API_URL` | Bearer shop token from `vendure-auth-token` response header; stored in `commerce_sessions` (never sent to the browser) |
| Admin `/admin-api` | `VENDURE_ADMIN_API_URL` | `AdminLogin` with superadmin env; token cached in the adapter |

Channel: header `vendure-token` (default `__default_channel__`).

Queries/mutations live in `platform-core/src/commerce/vendure/operations.ts`. The adapter implements list/get products, cart, checkout, seller catalog, fulfill, promotions, etc.

**Reverse (events):** Vendure `AdohiBridgePlugin` HMAC-POSTs `{ type, payload }` to Core `POST /api/v1/commerce/events`. Core verifies `VENDURE_WEBHOOK_SECRET` and writes the outbox (optional NATS).

---

## NestJS ↔ Payload

**Protocol:** HTTP REST (`fetch` in `payload-content.provider.ts`).

- Auth: `Authorization: users API-Key ${PAYLOAD_SERVICE_TOKEN}`
- Used paths: `/api/content-scopes`, `/api/articles`, `/api/pages` (draft query, PATCH publish)

Core ensures a ContentScope for the Space, then creates/updates/publishes documents. Article bodies stay in Payload; Core keeps a reference row.

---

## NestJS ↔ Next.js

**Live data (`NEXT_PUBLIC_ADOHI_DATA_MODE=live`):**

1. Browser `fetch("/api/v1/...")` from `frontend/adohi/src/services/api/client.ts` (`credentials: same-origin`, `X-Adohi-Space-Id`, `X-Correlation-Id`).
2. Next route `src/app/api/v1/[...path]/route.ts` forwards to `${ADOHI_CORE_URL}/api/v1/...`.
3. It copies cookie `adohi_session` to Core cookie `adohi_core_session`.

Auth is **not** under `/api/v1`:

```text
/auth/login  →  Core GET /auth/keycloak  →  Keycloak
  → Core /auth/keycloak/callback
  → /auth/callback?handoff=  →  Core POST /auth/session/handoff
  → set httpOnly adohi_session
```

Core `AuthGuard` accepts that cookie or a Bearer JWT. Space context comes from `X-Adohi-Space-Id`. Capabilities are enforced in Core, not in Next.

**Fixtures mode** skips Core and uses in-browser mocks.

---

## Files to open

| Connection | Files |
| --- | --- |
| Commerce adapter | `platform-core/src/commerce/vendure/vendure.adapter.ts`, `graphql-client.ts`, `operations.ts` |
| Content adapter | `platform-core/src/content/payload-content.provider.ts` |
| Core HTTP API | `commerce.controller.ts`, `content.controller.ts`, `tools.controller.ts` |
| Next BFF | `frontend/adohi/src/app/api/v1/[...path]/route.ts` |
| Next client | `frontend/adohi/src/services/api/client.ts`, `repositories/commerce.ts`, `repositories/tools.ts` |
| Vendure → Core events | `vendure/apps/server/src/plugins/adhoi-bridge/adhoi-bridge.plugin.ts` |
