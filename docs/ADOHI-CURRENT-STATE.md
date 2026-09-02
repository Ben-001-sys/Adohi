# Adohi — Current State & Architecture

Status legend used throughout:

- **✅ Verified** — confirmed in source, configuration, or tests
- **⚠️ Partially verified** — code exists but is gated, stubbed, leftover, or not end-to-end proven
- **📋 Documented/planned** — described in docs/plans, not implemented as described
- **❓ Could not verify** — runtime state, secrets, or live connectivity not inspectable from the repo alone

This document is an as-is map of the repository as of the audit. **Code is the source of truth.** Older documents that contradict this file are called out in §22.

---

## 1. Executive Summary

Adohi is a **multi-context (Space) platform** whose product UI is a Next.js 15 app. The browser talks to **NestJS Platform Core** only. Commerce is **Vendure 3.7.2** (GraphQL Shop + Admin APIs). Editorial content is **Payload CMS 3.88** (REST). Identity is **Keycloak** (OIDC). Tools that are uniquely Adohi (saved items, collections, plans, decisions, notes, shares) live in **Core Postgres**, not in Vendure or Payload.

```text
Browser (frontend/adohi :3010)
    → same-origin /api/v1 BFF
        → NestJS Platform Core (:3020)
            ├── Postgres `adohi_platform` (identity, tenancy, tools, refs, outbox)
            ├── Keycloak OIDC (login)
            ├── Vendure GraphQL Shop + Admin (:3040)   [commerce engine]
            ├── Payload REST (:3000)                 [CMS documents]
            └── NATS JetStream (optional outbox fan-out)
```

**What is implemented today (✅):**

- Keycloak login for the Adohi app via Core OIDC + HMAC-signed session cookie + frontend handoff
- Space/Account/Brand/Membership/role capabilities in Core
- Tools (capture, collections, lists, plans, tasks, reminders, today, decisions, notes, owned items, shares)
- Commerce facade wrapping Vendure (catalog, cart, checkout with dummy payment, buyer orders, seller catalog/inventory/orders/promotions/channels, return policy snapshots, HMAC event ingest, outbox)
- Content facade wrapping Payload Articles/Pages + ContentScopes
- Traefik TLS hosts for Adohi UI, Core, Payload, Vendure API/dashboard/storefront, Keycloak

**What is leftover / parallel, not Adohi product runtime:**

- `medusa/` — Medusa DTC starter; **not imported** by Core or `frontend/adohi`
- Payload **ecommerce plugin + Stripe + shop UI** still wired inside `payload/` but Adohi does not use it as the catalog
- Vendure **Next.js storefront** (`vendure/apps/storefront`) — operator/SSO sandbox, not the buyer UI
- `frontend/adohi-frontend-foundation` — static HTML prototype + screenshot references

**What is UI-present but not live-backed:** notifications, activity feeds, affiliate, promote (ad campaigns), audience, analytics, creator public profiles, events, requests, integrations, membership directory, server-side search.

---

## 2. Repository Structure

Repository root: `/home/ubuntu/sso-test` (also a git repo).

| Path | Role | Status |
| --- | --- | --- |
| `frontend/adohi/` | Product UI (Next.js 15, port 3010) | ✅ live + fixtures modes |
| `frontend/adohi-frontend-foundation/` | Visual/HTML prototype + `ui-images/` | ✅ design reference only |
| `platform-core/` | NestJS 11 Platform Core | ✅ implemented |
| `vendure/apps/server/` | Vendure 3.7.2 commerce engine | ✅ implemented |
| `vendure/apps/storefront/` | Vendure Next.js storefront | ⚠️ operator leftover |
| `payload/` | Payload CMS 3.88 (ecommerce template + Adohi collections) | ✅ CMS used; ecommerce leftover |
| `medusa/` | Medusa backend + storefront | 📋 leftover; not in Adohi runtime |
| `infrastructure/` | Docker Compose (Postgres, Redis, Keycloak, NATS) + Traefik | ✅ |
| `docs/` | Architecture and integration notes | ⚠️ mixed freshness |
| `.agents/` | Agent skills (Medusa-oriented + local Adohi skills) | n/a |
| Root `package.json` | Only `react-jwt` — **not** a workspace orchestrator | ✅ |

There is **no** root Docker Compose, **no** `.github/` CI, **no** Kubernetes manifests, **no** systemd unit files (`infrastructure/systemd/` is empty).

### 2.1 Generated vs source

| Generated / ephemeral | Treat as |
| --- | --- |
| `frontend/adohi/.next/`, `payload/.next/`, `platform-core/dist/` | Build output |
| `payload/src/payload-types.ts` | Generated types |
| `vendure/apps/server/src/gql/` | gql.tada stubs |
| `node_modules/` | Dependencies |
| `medusa/.sso-backup-*` | Backup of earlier SSO work |

---

## 3. System Architecture

### 3.1 Runtime topology (verified from Traefik + compose + env examples)

```text
                    Let's Encrypt (Traefik v3)
                              |
    +------------+------------+------------+-------------+--------------+
    |            |            |            |             |              |
 ado hi      core.adohi   payload     vendureapi   vendureback    vendurefront
 :3010         :3020       :3000       :3040        :5173          :3001
 Next.js      NestJS      Payload     Vendure     Dashboard      Storefront
 Adohi UI     Platform     CMS         Shop+Admin  (Vite)        (operator)
              Core
                    \
                     +-- host processes (not in Compose)
                              |
              Docker network sso-test-data
                    |
         Postgres 17    Redis 8    Keycloak 26.7    NATS 2.10 JetStream
         :5432          :6379      :8080 (public    :4222 / :8222
                                    keycloak.emma…)
```

Public hosts (✅ `infrastructure/traefik/dynamic/payload.yml`):

| Host | Upstream |
| --- | --- |
| `adohi.benuel.dedyn.io` | `host.docker.internal:3010` (`frontend/adohi`) |
| `core.adohi.benuel.dedyn.io` | `:3020` (`platform-core`) |
| `payload.emma.benuel.dedyn.io` | `:3000` |
| `vendureapi.emma.benuel.dedyn.io` | `:3040` |
| `vendureback.emma.benuel.dedyn.io` | `:5173` |
| `vendurefront.emma.benuel.dedyn.io` | `:3001` |
| `keycloak.emma.benuel.dedyn.io` | Keycloak container `:8080` |

**Stale:** `progress.md` (2026-08-29) says `adohi.benuel.dedyn.io` routes to the Vendure storefront. Traefik now points that host at **3010**.

### 3.2 Intended product boundary (matches `docs/architecture.md` and code)

- The Adohi browser **must not** call Vendure, Payload, Keycloak token endpoints, Postgres, NATS, or a PSP directly.
- Core translates Adohi DTOs (`AdohiProduct`, `AdohiCart`, `AdohiOrder`, content documents) and stores **external references**, not shadow catalogs.

---

## 4. Component Responsibilities

| Component | Owns | Does not own |
| --- | --- | --- |
| **Next.js Adohi** | UX, BFF proxy, session cookie `adohi_session`, Space hint cookie, fixtures demo | Commerce engine, CMS storage, Keycloak tokens |
| **NestJS Core** | Principal, Account, Brand, Space, memberships, capabilities, entitlements, sessions, tools, `external_references`, commerce sessions/stores/policies/outbox/idempotency, content/commerce **facades** | Product/order rows, CMS documents, passwords |
| **Vendure** | Products, variants, prices, inventory, cart/order, payments (dummy), shipping methods, promotions, channels, commerce customers, assets, default search index | Adohi Principal, tools collections, CMS articles |
| **Payload** | Articles, Pages, ContentScopes, Media, Users (CMS), versions/drafts | Adohi catalog (even though ecommerce plugin is still installed) |
| **Keycloak** | Credentials, OIDC clients, realm users (`sub`) | Adohi `principals.id` |
| **NATS** | Optional publish of outbox events | Checkout success (checkout does not wait on NATS) |
| **Redis** | Present in Compose | **Not used by platform-core** (❓ Vendure/Keycloak may use it if configured; Core does not) |
| **Medusa** | None in Adohi path | Entire tree is leftover |

### 4.1 Duplicate “collection” concept (important)

| Name | System | Meaning |
| --- | --- | --- |
| Adohi Collection | Core `collections` + `/api/v1/collections` | User-organized saved groups |
| Vendure Collection | Vendure catalog | Merchandising tree |
| Adohi `/commerce/collections` | Core wrap of Vendure | Catalog collections |
| Payload Categories | Payload leftover | Template taxonomy; not used by Core adapter |

---

## 5. Communication Architecture

### 5.1 Frontend → NestJS (primary product path) ✅

```text
Browser fetch("/api/v1/...")
  → frontend/adohi/src/services/api/client.ts   (credentials: same-origin, X-Correlation-Id, X-Adohi-Space-Id)
  → frontend/adohi/src/app/api/v1/[...path]/route.ts
  → ${ADOHI_CORE_URL}/api/v1/...
     Cookie: adohi_core_session=<value of adohi_session>
     Header: X-Adohi-Space-Id
```

| Item | Value |
| --- | --- |
| Protocol | HTTPS (public) / HTTP locally; REST JSON |
| Auth | HttpOnly cookie `adohi_session` mapped to Core `adohi_core_session` |
| Authz | Core `AuthGuard` + `ContextGuard` + `CapabilityGuard` |
| Errors | JSON via `AppExceptionFilter`; frontend `AdohiApiError` |

Login **does not** go through `/api/v1`:

```text
GET /auth/login  (Next)
  → redirect CORE_PUBLIC_URL/auth/keycloak?returnTo=.../auth/callback
  → Keycloak
  → GET CORE /auth/keycloak/callback
  → redirect frontend /auth/callback?handoff=
  → POST CORE /auth/session/handoff { token }
  → set cookie adohi_session
```

### 5.2 NestJS → Vendure ✅

```text
CommerceService
  → COMMERCE_PROVIDER (VendureAdapter if env complete)
  → vendureGraphql() POST JSON GraphQL
  → VENDURE_SHOP_API_URL  (/shop-api)
  → VENDURE_ADMIN_API_URL (/admin-api)
```

| Item | Detail |
| --- | --- |
| Files | `platform-core/src/commerce/vendure/graphql-client.ts`, `operations.ts`, `vendure.adapter.ts` |
| Auth Shop | Bearer shop session token stored in `commerce_sessions.shop_token`; channel header `vendure-token` (default `__default_channel__`) |
| Auth Admin | `AdminLogin` mutation with `VENDURE_SUPERADMIN_USERNAME` / `PASSWORD`; token cached in adapter |
| Browser | Never sees Vendure tokens |

If Shop/Admin URLs or superadmin credentials are missing and `NODE_ENV !== test`, Core uses `UnconfiguredCommerceProvider` (empty lists / mutations fail). Tests use `InMemoryCommerceProvider` unless `VENDURE_LIVE_TEST=true`.

### 5.3 NestJS → Payload ✅

```text
ContentService
  → PayloadContentProvider
  → fetch PAYLOAD_API_URL + /api/content-scopes | /api/articles | /api/pages
  → Authorization: users API-Key ${PAYLOAD_SERVICE_TOKEN}
```

File: `platform-core/src/content/payload-content.provider.ts`.

Draft/publish: create with `?draft=true`; publish PATCHes `_status: published` and `editorialState: published`.

### 5.4 Vendure → NestJS (events) ✅ / ⚠️ vs docs

```text
AdohiBridgePlugin (EventBus)
  → POST ADOHI_CORE_EVENTS_URL
  → HMAC-SHA256 hex in header x-adhoi-signature
  → CommerceController POST /api/v1/commerce/events (@Public)
  → OutboxService.enqueue
  → optional NATS subject adohi.commerce.${type}
```

**Actually subscribed events:** `product.changed`, `order.state_changed`, `fulfillment.changed`, `promotion.changed`.

**Documented but not in plugin:** `payment.changed`, `refund.changed` (`docs/commerce-integration.md`).

### 5.5 NestJS → NATS ⚠️

`OutboxService` connects if `NATS_URL` is set. If unset, pending rows are marked published locally. If URL is set but NATS is down, retries up to 20 then `failed`. Checkout does not wait on publish.

### 5.6 Frontend ↛ Vendure / Payload ✅

No GraphQL client, no Payload SDK, no `NEXT_PUBLIC` Vendure URLs in `frontend/adohi`.

### 5.7 Vendure storefront → Vendure Shop API ⚠️

`vendure/apps/storefront` talks to Shop GraphQL directly (starter + Keycloak overlays). This is **not** the Adohi product path.

### 5.8 Payload admin/storefront → Payload ⚠️ leftover

Payload Next app still has shop/checkout routes and Stripe plugin. Adohi UI does not use them.

---

## 6. Frontend

**App:** `frontend/adohi` — Next.js **15.5.9**, React 19, App Router, Turbopack, port **3010**, bind `0.0.0.0` on `npm start`.

**Modes:** `NEXT_PUBLIC_ADOHI_DATA_MODE=live` (default in `.env.example`) vs `fixtures` (foundation demo; Playwright default).

### 6.1 Structure

| Area | Path |
| --- | --- |
| Routes | `src/app/(app)/**/page.tsx` |
| Shell | `src/components/shell/AppShell.tsx`, `Overlays.tsx` |
| Live commerce UI | `src/features/commerce/LiveCommerce.tsx` |
| Tools UI | `src/features/tools/ToolPages.tsx` |
| Fixture/demo pages | `CommercePages.tsx`, `PersonalPages.tsx`, `CompletePages.tsx`, `OpsPages.tsx`, `SpacePages.tsx` |
| API client | `src/services/api/client.ts` |
| Repositories | `src/repositories/commerce.ts`, `tools.ts`, `identity.ts` |
| State | `src/context/AppProvider.tsx` (React context; **no** Redux/Zustand/React Query) |
| Middleware | `src/middleware.ts` |
| BFF | `src/app/api/v1/[...path]/route.ts` |
| Auth routes | `src/app/auth/{login,callback,logout,dev}/route.ts` |
| Types | `src/services/api/types.ts` |

### 6.2 Authentication shell

- Live: middleware requires `adohi_session` except public prefixes (`/`, `/welcome`, `/login`, `/shared`, `/invitations`, `/discover`, `/creator`, `/events`, `/requests`, `/products`, `/auth`, `/api`).
- Fixtures: middleware is a no-op.
- Layout `(app)/layout.tsx` wraps `AppShell` (topbar, sidebar, bottom nav, search/create/share overlays).

### 6.3 Route inventory

| Route | Purpose | Component | Backend | Auth (live) | Status |
| --- | --- | --- | --- | --- | --- |
| `/` | Home | `HomePage` / welcome if anonymous | `/me` when live | Public | ✅ |
| `/welcome` | Marketing | `WelcomePage` | — | Public | ✅ |
| `/login` | Sign in CTA | `LoginPage` | `/auth/login` | Public | ✅ |
| `/discover` | Discovery | `DiscoverPage` + `LiveDiscoverProducts` | `/commerce/products` | Public | ✅ / ⚠️ events-requests fixture |
| `/saved` | Saved inbox | `SavedPage` | `/capture` | Required | ✅ |
| `/collections`, `/collections/[id]` | User collections | `CollectionsPage` | `/collections` | Required | ✅ |
| `/plans`, `/plans/[id]` | Plans | `PlansPage` | `/plans` | Required | ✅ |
| `/cart` | Cart | `LiveCartPage` | `/commerce/cart` | Required | ✅ |
| `/checkout` | Checkout | `LiveCheckoutPage` | `/commerce/checkout` | Required | ✅ dummy PSP |
| `/products/[id]` | PDP | `LiveProductPage` | `/commerce/products/:id` | Public | ✅ |
| `/purchases`, `/orders`, `/orders/[id]` | Orders | `OrdersListPage` / `OrderDetailPage` | `/commerce/orders` | Required | ✅ |
| `/catalog` | Seller catalog | `LiveCatalogPage` | `/commerce/seller/products` | Required | ✅ |
| `/inventory` | Seller stock | `LiveInventoryPage` | `/commerce/inventory` | Required | ✅ |
| `/promotions` | Coupons | `LivePromotionsPage` | `/commerce/promotions` | Required | ✅ Vendure wrap |
| `/channels` | Channels | `LiveChannelsPage` | `/commerce/channels` | Required | ✅ |
| `/customers` | Commerce customers | `LiveCustomersPage` | `/commerce/customers` | Required | ✅ |
| `/content`, `/content/[id]` | CMS docs | `ContentPage` | `/content` | Required | ✅ |
| `/create/[kind]` | Create drafts | `CreatePage` | tools/content APIs | Required | ✅ kinds that map to APIs |
| `/decisions`, `/decisions/[id]` | Compare/decide | `DecisionsPage` | `/decisions` | Required | ✅ |
| `/notes` | Notes | `NotesPage` | `/notes` | Required | ✅ |
| `/lists`, `/lists/[id]` | Checklists | `ListsPage` | `/lists` | Required | ✅ |
| `/today` | Today | `TodayPage` | `/today` | Required | ✅ |
| `/remember` | Owned items | `RememberPage` | `/owned-items` | Required | ✅ |
| `/shares` | Share links | `SharesPage` | `/shares` | Required | ✅ |
| `/shared/[token]` | Public share | `SharedPage` | `GET /shares/:token` | Public | ✅ |
| `/space/[slug]` | Public Space | `PublicSpaceView` | `GET /spaces/:id/profile` (SEO, follow/join/intent, public collections) | Public | ✅ |
| `/following` | Followed Spaces | `FollowingPage` | `GET /me/following` | Required | ✅ |
| `/settings`, `/you` | Settings | `SettingsPage` | logout | Required | ⚠️ mostly UI |
| `/members` | Members | `MembersPage` | invite/leave APIs | Required | ✅ |
| `/invitations/[id]` | Accept invite | `InvitationPage` | `/invitations/:id` | Public | ✅ |
| `/notifications` | Alerts | `NotificationsPage` | none | Required | 📋 live empty |
| `/activity` | Activity | `ActivityPage` | none | Required | 📋 live empty |
| `/offline` | Sync/offline | `OfflinePage` | local | Required | ⚠️ fixture-oriented |
| `/creator` | Public creator | `CreatorPublicPage` | live: public Space / Discover | Public | ✅ |
| `/events/[id]` | Event | `EventPage` | none | Public | 📋 |
| `/requests/[id]` | Request | `RequestPage` | none | Public | 📋 |
| `/audience` | Audience | `AudiencePage` | none | Required | 📋 |
| `/analytics` | Analytics | `AnalyticsPage` | none | Required | 📋 |
| `/affiliate` | Affiliate | `AffiliatePage` | none | Required | 📋 |
| `/promote` | Ad campaigns | `PromotePage` | none | Required | 📋 (not Vendure promos) |
| `/integrations` | Integrations | `IntegrationsPage` | none | Required | 📋 |
| `/auth/login` | OIDC start | route | Core `/auth/keycloak` | Public | ✅ |
| `/auth/callback` | Handoff | route | Core `/auth/session/handoff` | Public | ✅ |
| `/auth/logout` | Logout | route | Core `/auth/logout` | Public | ✅ |
| `/auth/dev` | Dev session | route | Core `/auth/dev/session` | Gated | ⚠️ |
| `/api/v1/*` | BFF | catch-all | Core | Public matcher; Core enforces | ✅ |

No `/search` or `/compare` routes. Search is a shell modal. Compare is `/decisions`.

### 6.4 Frontend → backend clients

| Client | File | Notes |
| --- | --- | --- |
| `adohiFetch` / `api.*` | `src/services/api/client.ts` | Browser → `/api/v1` |
| Server helpers | `src/services/api/server.ts` | `ADOHI_CORE_URL`, cookie names |
| Identity | `src/repositories/identity.ts` | `/me`, `/me/context` |
| Tools + content + spaces | `src/repositories/tools.ts` | REST as above |
| Commerce | `src/repositories/commerce.ts` | `/commerce/*` |
| Checkout idempotency | `checkoutRepository.place` | `Idempotency-Key` header |

---

## 7. NestJS Core

**Package:** `@adohi/platform-core` — NestJS 11, TypeORM, Postgres, Pino, `jose`, optional `nats`.

**Listen:** `0.0.0.0:${PORT??3020}` (`src/main.ts`). Global prefix `api/v1` except unversioned health/auth/openapi (`src/common/http-app.ts`).

### 7.1 Global pipeline ✅

| Piece | File |
| --- | --- |
| Correlation middleware | `src/common/correlation.middleware.ts` |
| `AuthGuard` | `src/identity/auth.guard.ts` — Bearer JWT **or** signed session cookie |
| `ContextGuard` | `src/spaces/context.guard.ts` — Space from `x-adohi-space-id` |
| `CapabilityGuard` | `src/authorization/capability.guard.ts` — `@RequireCapability` |
| `ValidationPipe` | whitelist + forbidNonWhitelisted |
| `AppExceptionFilter` | `src/common/http-exception.filter.ts` |
| Interceptors | **none** |

### 7.2 Capability map

| Capability | Module | Controller | Service | Database | External | Status |
| --- | --- | --- | --- | --- | --- | --- |
| Health | Health | `HealthController` | DataSource ping | Postgres | — | ✅ |
| Auth / session | Identity | `AuthController` | `SessionService`, `IdentityService` | sessions, oidc_login_states, handoffs | Keycloak | ✅ |
| Me / context | Me | `MeController` | `ContextService` | spaces/memberships | — | ✅ |
| Capabilities | Authorization | `CapabilitiesController` | PDP `InProcessCapabilityPolicy` | `capabilities` | — | ✅ |
| Accounts | Accounts | `AccountsController` | `AccountsService` | `accounts` | — | ✅ |
| Brands | Brands | `BrandsController` | `BrandsService` | `brands` | — | ✅ |
| Spaces | Spaces | `SpacesController` | `SpacesService` | `spaces` | — | ✅ |
| Memberships / invites / roles | Memberships | `MembershipsController` | `MembershipsService` | memberships, invitations, role_bindings | — | ✅ |
| Entitlements | Entitlements | read via `/me/entitlements`, `/entitlements/resolve` | `EntitlementsService.grant` **no public grant route** | `entitlements` | — | ⚠️ |
| Configuration | Configuration | `ConfigurationController` | `ConfigurationService` | `configurations` | — | ✅ |
| Content | Content | `ContentController` | `ContentService` | `external_references` | Payload | ✅ / stub if env missing |
| Commerce | Commerce | `CommerceController` | `CommerceService` | stores, sessions, policies, outbox, idempotency, refs | Vendure | ✅ / stub if env missing |
| Tools | Tools | `ToolsController` | `ToolsService` | tools tables | — | ✅ |
| Audit | Audit | `AuditController` | `AuditService` | `audit_events` | — | ✅ |
| External refs | ExternalReferences | (used by services) | `ExternalReferencesService` | `external_references` | — | ✅ |

**Business logic in Core:** tenancy, capability PDP, Adohi IDs, cart session persistence, return **policy** documents, idempotency, outbox, tools CRUD, content/commerce DTO mapping.

**Delegated:** catalog, cart engine, checkout payment, fulfillment mechanics, CMS documents.

### 7.3 API surface (Core)

Unversioned: `GET /health`, `/ready`, `/version`; `GET /auth/keycloak`, `/auth/keycloak/callback`; `POST /auth/session/handoff`, `/auth/dev/session`; `GET|POST /auth/logout`; `GET /api/openapi.json`.

Versioned under `/api/v1` — see controllers listed in §25. Commerce lives at `/api/v1/commerce/...`. Tools are **unprefixed** on the controller (`/api/v1/capture`, `/collections`, `/plans`, …) which collides in name with `/api/v1/commerce/collections` (Vendure).

---

## 8. Vendure Commerce

**Version:** 3.7.2 (`vendure/apps/server/package.json`). Config: `vendure/apps/server/src/vendure-config.ts`. Worker: `src/index-worker.ts`.

### 8.1 What Vendure provides (defaults) vs Adohi use

| Feature | In Vendure | Adohi usage |
| --- | --- | --- |
| Channels | Default channel `__default_channel__` | Core binds Business Space `CommerceStore` via `ExternalReference`; **does not** auto-create a channel per seller |
| Catalog / products / variants | Default | Wrap Shop+Admin GraphQL |
| Collections | Default | Wrap as `/commerce/collections`; `/commerce/categories` **aliases** collections |
| Facets | Default engine | **Not** exposed on Core controller |
| Orders / carts | Shop `activeOrder` | Wrap; Core stores shop token in `commerce_sessions` |
| Customers | Default + optional Keycloak auto-register shop | Core lists via Admin GraphQL; Adohi Principal ≠ Vendure customer unless mapped in refs |
| Promotions | Default | Wrap Admin GraphQL; UI `/promotions` |
| Shipping | Seeded methods | Core `GET checkout/shipping-methods` |
| Payments | **`dummyPaymentHandler` only** | Checkout `addPaymentToOrder`; no Stripe in Vendure |
| Inventory | Variant `stockOnHand` | Seller inventory API |
| Administrators | Superadmin env | Core uses superadmin for Admin API |
| Custom fields | `customFields: {}` | **None** |
| Plugins | GraphiQL, AssetServer, Scheduler, JobQueue (DB buffer), DefaultSearch, Email (devMode), Dashboard | Defaults |
| Custom plugin | `AdohiBridgePlugin` | HMAC events to Core |
| Keycloak plugin | `@datasolution/vendure-plugin-keycloak` | Registers only if admin Keycloak env complete; **separate** from Adohi-Core OIDC client |
| Custom resolvers | None in-repo besides Keycloak plugin | — |
| Search | `DefaultSearchPlugin` | **Adohi UI does not call it**; live search filters workspace client-side |

### 8.2 Integration modes (how Adohi uses each feature)

1. **Uses Vendure directly** — Vendure Dashboard / GraphiQL / storefront (operators only).
2. **Wraps through NestJS** — almost all buyer/seller commerce in `frontend/adohi`.
3. **Extends Vendure** — event bridge + optional Keycloak plugin.
4. **Reimplements outside Vendure** — Adohi tools collections, return **policy** snapshots, Adohi product UUIDs in `external_references`.
5. **Planned only** — PSP, per-seller channels, ledger/commission/payout, payment/refund event types in the bridge.

### 8.3 Storefront

Not the product UI. README and Traefik treat `:3001` as operator. Storefront still implements Keycloak cookies `adohi-sso-*` and a full Shop API client.

---

## 9. Payload CMS

**Version:** 3.88.0. Config: `payload/src/payload.config.ts`. DB: `@payloadcms/db-postgres` via `DATABASE_URL`.

### 9.1 Collections / globals used by Adohi

| Slug | File | Adohi use |
| --- | --- | --- |
| `content-scopes` | `src/collections/ContentScopes.ts` | Scope per Space/Brand; `adohiSpaceId` metadata only |
| `articles` | `src/collections/Articles/` | Primary documents Core creates |
| `pages` | `src/collections/Pages/` | Core can target `type=page`; writes `adminOnly` (⚠️ service role may be blocked on Pages) |
| `media` | `src/collections/Media.ts` | Local `public/media`; Core adapter **does not** upload media |
| `users` | `src/collections/Users/` | Roles `admin` \| `customer` \| `service`; API keys for Core |

Globals `Header` / `Footer`: Payload template nav, not Adohi shell.

### 9.2 Access

`adminOrService` for ContentScopes and typical article writes. Service user uses `Authorization: users API-Key …`.

Draft/publish: Payload versions + `_status` + `editorialState`.

### 9.3 Plugins

| Plugin | Status |
| --- | --- |
| SEO | Wired |
| Form builder | Wired (payments field off) |
| Ecommerce + Stripe | **Still wired** — leftover catalog/cart/orders in this process |
| `@payloadcms/plugin-mcp` | In `package.json`, **not** registered |

Keycloak endpoints: `payload/src/endpoints/auth/keycloak.ts` for **Payload admin/customer** SSO — parallel to Core, not used by `frontend/adohi`.

### 9.4 Frontend / NestJS

Adohi UI → Core `/content` only. NestJS is the only Adohi caller of Payload REST for articles/scopes.

---

## 10. Authentication & Authorization

### 10.1 Adohi product auth (verified)

```text
User
 ↓  GET frontend/adohi/src/app/auth/login/route.ts
Identity Provider: Keycloak realm from KEYCLOAK_ISSUER (example: sso-test)
 ↓  Authorization code + PKCE (Core KeycloakOidcClient)
Token: id_token validated with jose + JWKS (nonce)
 ↓  IdentityService.resolveFromExternalIdentity / provision
     Principal + IdentityReference(provider=keycloak, subject=sub)
     first login also Account + Space + Membership + OWNER
 ↓  SessionService.createSession → cookie adohi_core_session (HMAC SESSION_SECRET)
 ↓  handoff token → frontend sets adohi_session
 ↓  subsequent API: AuthGuard cookie or Authorization: Bearer (OidcJwtIdentityProvider)
 ↓  ContextGuard: x-adohi-space-id or lastSpaceId
 ↓  CapabilityGuard / in-process PDP
 ↓  Vendure: shop session token in DB; Payload: service API key
```

**Users:** Core `principals` (UUIDv7). Keycloak `sub` is **not** the Adohi id (`identity_references`).

**Roles:** `OWNER` | `ADMIN` | `MEMBER` (`role_bindings`). Seller extras only if `space.type === BUSINESS` and OWNER/ADMIN (`capability-map.ts`).

**Tenancy:** Space is the membership context. Personal vs Business is `spaces.type`, not a second login.

**Admin (Adohi):** capability `account.manage` / `space.manage` — not Keycloak realm-admin.

**Seller:** BUSINESS space + seller capabilities → `/commerce/seller/*`.

**Buyer:** `commerce.enabled` on all default roles including MEMBER.

**CMS:** `content.view|manage|publish` in Core; Payload enforces service/admin separately.

**Commerce engine login:** Vendure superadmin is a **service account** used by Core, not the end user.

### 10.2 Parallel Keycloak clients (easy to confuse)

| Client (from examples / scripts) | Used by |
| --- | --- |
| `adohi-core` | Platform Core OIDC (`KEYCLOAK_CLIENT_ID`) |
| `adohi-vendure-admin` / `adohi-vendure-shop` | Vendure plugin + storefront (`progress.md`; ⚠️ secrets may be unset) |
| Payload `KEYCLOAK_CLIENT_ID` | Payload admin/customer SSO |

`progress.md` still lists Vendure shop/admin SSO as blocked on client secrets. That does **not** block Adohi-Core login if `adohi-core` is configured.

### 10.3 Dev auth ⚠️

`POST /auth/dev/session` only when `AUTH_MODE=dev` or `NODE_ENV=test`. Frontend `POST /auth/dev` if `NEXT_PUBLIC_ADOHI_DEV_AUTH` / `ADOHI_ALLOW_DEV_AUTH`.

---

## 11. Data Ownership

| Entity | System of record | Database | Accessed through | Important files |
| --- | --- | --- | --- | --- |
| Principal / user mapping | Core | `principals`, `identity_references` | `/me`, Auth | `identity.service.ts` |
| Keycloak user | Keycloak | Keycloak DB | OIDC | Keycloak |
| Account / Brand / Space | Core | `accounts`, `brands`, `spaces` | `/accounts`, `/spaces` | `spaces.service.ts` |
| Membership / invite / role | Core | memberships, invitations, role_bindings | MembershipsController | `memberships.service.ts` |
| Capability catalog | Core | `capabilities` | seed + `/capabilities` | `capability.seed.ts` |
| Entitlement grants | Core | `entitlements` | list/resolve; grant internal | `entitlements.service.ts` |
| Session | Core | `application_sessions` | cookie | `session.service.ts` |
| Saved item | Core | `saved_items` | `/capture` | `tools.service.ts` |
| Adohi Collection | Core | `collections` | `/collections` | `collection.entity.ts` |
| List / plan / task / reminder | Core | lists, plans, tasks, reminders | tools routes | persistence/* |
| Decision | Core | `decisions` + candidates/criteria | `/decisions` | `decision.entity.ts` |
| Note / owned item / share | Core | notes, owned_items, shares | tools routes | |
| Product / variant / price / stock | **Vendure** | Vendure Postgres | GraphQL via adapter | `vendure.adapter.ts` |
| Adohi product id | Core ref | `external_references` (provider=vendure) | `toAdohiProduct` | `external-references.service.ts` |
| Cart / order | **Vendure** | Vendure | Shop/Admin GraphQL | `commerce.service.ts` |
| Shop session token | Core | `commerce_sessions` | never browser | `commerce-session.entity.ts` |
| CommerceStore | Core | `commerce_stores` | `/commerce/store` | `commerce-store.entity.ts` |
| Return policy | Core | `commerce_policies` + snapshots | `/commerce/policies` | policy entities |
| CMS article/page | **Payload** | Payload Postgres | Payload REST | `payload-content.provider.ts` |
| Content Adohi id | Core ref | `external_references` (provider=payload) | `/content` | `content.service.ts` |
| Media files | Payload disk | `payload/.../public/media` | Payload admin | `Media.ts` |
| Outbox | Core | `outbox_events` | webhook + commerce | `outbox.service.ts` |
| Payload ecommerce products | Payload (leftover) | Payload | Payload shop | **not** Adohi path |
| Medusa entities | Medusa | Medusa DB | unused | leftover |

**Duplication / sync:**

- Product exists in Vendure; Core stores UUID ↔ Vendure id. **No** product row copy. Listing uses `ensure` so public bind does not steal seller ownership (`docs/architecture.md` + adapter/service).
- Content lives in Payload; Core stores refs. **No** article body in Core.
- Payload ecommerce products vs Vendure products: **two catalogs in two apps**; Adohi uses Vendure only.
- Vendure Customer vs Core Principal: **not automatically the same person**. Checkout `setCustomerForOrder` uses checkout form email. ⚠️ no verified continuous sync job.
- Keycloak user vs Principal: mapped by `identity_references` unique `(provider, subject)`.

---

## 12. Buyer Flows

Only paths verified in `LiveCommerce.tsx` + Core + adapter.

### Browse / product detail ✅

```text
User opens /discover or /products/:id
 ↓ LiveDiscoverProducts / LiveProductPage
 ↓ productRepository.list|get → GET /api/v1/commerce/products[/:id]
 ↓ CommerceController (Public)
 ↓ CommerceService → Vendure ShopProducts / ShopProduct
 ↓ Adohi DTO + external_references
 ↓ UI cards / PDP
```

### Search ⚠️

```text
User types in shell or Discover
 ↓ AppProvider.search
 ↓ live: client filter over already-loaded workspace tools/content
 ↓ fixtures: MockSearchService
```

No Core search endpoint. Vendure `DefaultSearchPlugin` unused by Adohi UI.

### Save product ✅

```text
PDP Save
 ↓ productRepository.save → POST /commerce/products/:id/save
 ↓ CommerceService.saveProduct → ToolsService.capture (source=vendure)
 ↓ saved_items
 ↓ /saved
```

### Compare / decide ✅

```text
Compare action
 ↓ decisionRepository.create + candidates
 ↓ POST /decisions, POST /decisions/:id/candidates
 ↓ Core tools tables
 ↓ /decisions/:id
```

### Collections (Adohi, not Vendure) ✅

```text
/collections
 ↓ collectionRepository → /collections
 ↓ Core collections + members (saved_item or external_reference)
```

### Cart ✅

```text
Add to cart
 ↓ cartRepository.add { variantId, quantity }
 ↓ POST /commerce/cart/items
 ↓ loadSession (commerce_sessions)
 ↓ ShopAddItem GraphQL
 ↓ wrapCart (id = order code)
```

### Checkout ✅ (dummy payment)

```text
/checkout LiveCheckoutPage
 ↓ shippingMethods + place
 ↓ POST /commerce/checkout + Idempotency-Key
 ↓ set customer, addresses, shipping, coupon, transition, addPayment
 ↓ Vendure dummy handler
 ↓ outbox order.placed; OwnedItem on paid order (service + docs)
 ↓ AdohiOrder DTO
```

### Order history ✅

```text
/orders /purchases
 ↓ GET /commerce/orders
 ↓ ShopCustomerOrders / refs
 ↓ GET /commerce/orders/:id
 ↓ returns: POST /orders/:id/returns (policy in Core; refund mechanics in Vendure)
```

---

## 13. Seller Flows

Seller APIs require BUSINESS space + seller capabilities.

### Onboarding ⚠️

Provisioning creates a Personal (or typed) Space on first login. Creating a **Business** Space is `POST /api/v1/spaces`. `CommerceService.ensureStore` creates `commerce_stores` bound to default Vendure channel — **not** a new Vendure channel per seller.

### Product create / manage / inventory ✅

```text
/catalog LiveCatalogPage
 ↓ POST /commerce/seller/products
 ↓ AdminCreateProduct + variants
 ↓ PATCH seller product/variant; GET /commerce/inventory
```

### Orders / fulfill ✅

```text
/orders (seller)
 ↓ GET /commerce/seller/orders
 ↓ POST /commerce/seller/orders/:id/fulfill
 ↓ AdminFulfill GraphQL
```

### Promotions / channels / customers / dashboard ✅

Wrapped Admin GraphQL. UI pages exist.

### Content publishing ✅

```text
/content /create
 ↓ POST /content → Payload article draft
 ↓ POST /content/:id/publish
```

### Seller dashboard tools (affiliate, promote ads, analytics) 📋

UI routes exist; live mode shows empty / “coming later”. Distinct from `/promotions` (Vendure coupons).

---

## 14. Adohi-Specific Features

| Feature | What it does | UI | API | Logic | Storage | Other systems | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Spaces | Membership context / nav | AppShell switcher | `/spaces`, `/me/context` | `SpacesService`, `ContextService` | `spaces` | — | ✅ |
| Capture / Saved | Inbox of saved objects | `/saved` | `/capture`, `/saved/:id` | `ToolsService.capture` | `saved_items` | can point at Vendure product ids | ✅ |
| Collections | Organize members | `/collections` | `/collections` | Tools | `collections` | not Vendure collections | ✅ |
| Lists | Checklists | `/lists` | `/lists` | Tools | `lists` | — | ✅ |
| Plans / tasks / reminders / today | Planning | `/plans`, `/today` | `/plans`, `/tasks`, `/reminders`, `/today` | Tools | Postgres | — | ✅ |
| Decisions / compare | Candidates + criteria | `/decisions` | `/decisions` | Tools | decisions* | products via refs | ✅ |
| Notes | Notes | `/notes` | `/notes` | Tools | `notes` | — | ✅ |
| Remember / owned | Post-purchase owned items | `/remember` | `/owned-items` | Tools + commerce checkout | `owned_items` | Vendure order | ✅ |
| Shares | Token links | `/shares`, `/shared/:token` | `/shares` | Tools | `shares` | public GET | ✅ |
| Discover | Product browse | `/discover` | `/commerce/products` | Commerce wrap | Vendure | — | ✅ products; 📋 events/requests |
| Search | Command palette | overlay | none live | client filter / mock | memory | — | ⚠️ |
| Commerce tools (buyer) | Cart, checkout, orders | cart/checkout/orders | `/commerce/*` | Core + Vendure | Vendure + sessions | dummy pay | ✅ |
| Seller tools | Catalog, stock, fulfill, coupons | catalog/inventory/… | `/commerce/seller/*` | Core + Vendure | Vendure | — | ✅ |
| Content | Draft/publish articles | `/content` | `/content` | Core + Payload | Payload | REST | ✅ |
| Notifications | Attention inbox | `/notifications` | none | fixture data | — | — | 📋 live empty |
| Activity | Feed | `/activity` | none | fixture | — | — | 📋 |
| Affiliate / promote / audience / analytics / integrations / creator / events / requests | Social/growth | various | none live | toasts “coming later” | fixtures | — | 📋 |
| PWA / SW | Offline shell | `public/sw.js` | — | mock sync | localStorage fixtures | — | ⚠️ |

---

## 15. APIs

### 15.1 Adohi public API (the product API)

REST JSON on Core, prefixed `/api/v1` except auth/health. Frontend BFF same paths.

OpenAPI snippet for commerce: `GET /api/openapi.json` (`commerce.openapi.ts`).

### 15.2 Vendure GraphQL (server-side only)

Shop: `{VENDURE_SHOP_API_URL}` operations in `operations.ts` (`ShopProducts`, `ShopAddItem`, `ShopAddPayment`, …).

Admin: `AdminLogin`, `AdminCreateProduct`, `AdminFulfill`, `AdminRefund`, …

### 15.3 Payload REST (server-side only)

`/api/content-scopes`, `/api/articles`, `/api/pages` (+ draft query). Payload also exposes its own GraphQL/REST for the template shop — unused by Adohi UI.

### 15.4 MCP

Payload `plugin-mcp` is a dependency, **not** registered. No Adohi MCP server in-repo.

---

## 16. Events / Webhooks / Queues

| Mechanism | Where | Status |
| --- | --- | --- |
| Vendure EventBus → HMAC POST | `adhoi-bridge.plugin.ts` | ✅ 4 event types |
| Core webhook ingest | `POST /api/v1/commerce/events` | ✅ `VENDURE_WEBHOOK_SECRET` |
| Outbox table + 5s flush | `outbox.service.ts` | ✅ |
| NATS JetStream publish | `adohi.commerce.${type}` | ⚠️ optional |
| Vendure DefaultJobQueue | DB buffer | ✅ Vendure internal (email, search buffer, etc.) |
| Temporal / workers in Core | — | 📋 not present |
| Payload Stripe webhooks | `payload` script `stripe-webhooks` | leftover template |
| Ledger / notifications inbox | docs | 📋 not this phase (`docs/architecture.md`) |

---

## 17. Infrastructure & Deployment

```text
[Internet]
    → Traefik :443 (Let's Encrypt HTTP-01)
         → host.docker.internal:{3000,3001,3010,3020,3040,5173}
         → Keycloak container :8080

Compose (infrastructure/compose.yaml) on network sso-test-data:
  postgres:17  (127.0.0.1:5432)
  redis:8     (127.0.0.1:6379)   ← unused by Core
  keycloak:26.7.1
  nats:2.10    JetStream -js

App processes: expected to be started on the host (npm/pnpm), not containerized in this compose.
Vendure sample Dockerfile/compose under vendure/apps/server is scaffold, not Adohi topology.
```

**CI/CD:** no `.github/workflows`. **K8s:** none. **systemd:** empty dir.

**SSL:** Traefik certResolver `letsencrypt`.

**Service discovery:** Traefik file provider + Docker labels for Keycloak only.

**Object storage:** none for Adohi; Payload media is local disk (ephemeral if that host is treated as such).

**Monitoring:** Pino logs in Core; no APM/OTel in Core. Traefik access logs ❓ not fully documented here.

---

## 18. Testing

| Area | Type | Location | Verifies | Status |
| --- | --- | --- | --- | --- |
| Core rules/PDP | Unit (Jest) | `platform-core/test/unit/*.spec.ts` | capabilities, invitations, OIDC claims, content in-memory, Vendure slug | ✅ |
| Core DB provision | Integration | `test/integration/foundation.int.spec.ts`, `identity-mapping.int.spec.ts` | provision, identity races | ✅ needs Postgres |
| Payload adapter | Integration opt-in | `payload-adapter.opt-in.spec.ts` | live Payload | ⚠️ env gated |
| Core HTTP | API | `test/api/auth-session`, `security`, `tools-and-content`, `commerce`, `spaces-and-invitations`, `space-authorization`, `relationships`, `demo-alice-bob-sarah` | sessions, isolation, tools, public Spaces, invitations, role/removal, relationships, webhook HMAC | ✅ in-memory commerce |
| Adohi UI | Playwright | `frontend/adohi/e2e/journeys/*`, `e2e/visual/*` | nav, auth/tools, live commerce, screenshots | ⚠️ visual defaults **fixtures** |
| Payload | Vitest + Playwright | `payload/tests/int`, `tests/e2e` | articles/scopes; template frontend | ⚠️ ecommerce template too |
| Vendure server | — | none in-repo | bridge untested in vendure/ | 📋 gap |
| Vendure storefront | node:test + Playwright | `vendure/apps/storefront/tests`, `e2e/auth` | SSO callback hardening | ⚠️ not Adohi UI |
| Medusa | Jest (its own) | `medusa/apps/backend` | Medusa starter | leftover |
| `docs/testing.md` | — | empty | — | 📋 |

**Thin coverage:** live Vendure checkout E2E, Payload Pages via service role, seller multi-channel, NATS publish, Keycloak full browser login on Adohi host, notification/search APIs (none).

---

## 19. Configuration

**Do not put secret values in docs.** Names and purpose only.

### Platform Core (`platform-core/.env.example`)

```text
PORT                    HTTP listen (default 3020)
NODE_ENV                development | test | production
AUTH_MODE               oidc | dev
DB_HOST, DB_PORT, DB_NAME, DB_USERNAME, DB_PASSWORD
DB_SYNC, DB_LOGGING      TypeORM
CORE_PUBLIC_URL         Public Core URL (cookie secure, redirects)
FRONTEND_PUBLIC_URL    Allowed returnTo / handoff target
KEYCLOAK_ISSUER         OIDC issuer URL
KEYCLOAK_REALM
KEYCLOAK_CLIENT_ID      Adohi Core confidential client
KEYCLOAK_CLIENT_SECRET   secret
KEYCLOAK_REDIRECT_URI   /auth/keycloak/callback
SESSION_SECRET          HMAC for adohi_core_session
PAYLOAD_API_URL
PAYLOAD_SERVICE_TOKEN   Payload user API key (secret)
VENDURE_SHOP_API_URL
VENDURE_ADMIN_API_URL
VENDURE_CHANNEL_TOKEN
VENDURE_CHANNEL_TOKEN_HEADER
VENDURE_AUTH_TOKEN_HEADER
VENDURE_SUPERADMIN_USERNAME
VENDURE_SUPERADMIN_PASSWORD   secret
VENDURE_ASSET_URL       Asset proxy origin
VENDURE_WEBHOOK_SECRET   HMAC for events (secret)
NATS_URL                optional
VENDURE_LIVE_TEST       opt-in tests
PAYLOAD_LIVE_TEST       opt-in tests
```

### Frontend (`frontend/adohi/.env.example`)

```text
ADOHI_CORE_URL                 Server-side Core origin
FRONTEND_PUBLIC_URL
NEXT_PUBLIC_ADOHI_DATA_MODE     live | fixtures
NEXT_PUBLIC_ADOHI_DEV_AUTH
ADOHI_ALLOW_DEV_AUTH
CORE_PUBLIC_URL                used in auth redirects (server.ts)
```

E2E: `ADOHI_PORT`, `ADOHI_BASE_URL`, `ADOHI_CHROME`, `ADOHI_SKIP_SNAPSHOTS`, Playwright vars.

### Vendure server

```text
PORT / VENDURE_SERVER_PORT     typically 3040
APP_ENV
DB_HOST, DB_PORT, DB_NAME, DB_USERNAME, DB_PASSWORD, DB_SCHEMA
COOKIE_SECRET
SUPERADMIN_USERNAME, SUPERADMIN_PASSWORD
ADOHI_CORE_EVENTS_URL         http://127.0.0.1:3020/api/v1/commerce/events
ADOHI_EVENTS_SECRET            must match VENDURE_WEBHOOK_SECRET
KEYCLOAK_SERVER_URL, KEYCLOAK_REALM
KEYCLOAK_ADMIN_CLIENT_ID, KEYCLOAK_ADMIN_CLIENT_SECRET, KEYCLOAK_ADMIN_REDIRECT_URI
KEYCLOAK_SHOP_CLIENT_ID, KEYCLOAK_SHOP_CLIENT_SECRET, KEYCLOAK_SHOP_REDIRECT_URI
```

### Payload

```text
PAYLOAD_SECRET, DATABASE_URL
PAYLOAD_PUBLIC_SERVER_URL, NEXT_PUBLIC_SERVER_URL
KEYCLOAK_URL, KEYCLOAK_REALM, KEYCLOAK_CLIENT_ID, KEYCLOAK_CLIENT_SECRET
PAYLOAD_SSO_REDIRECT_URI
STRIPE_*                       leftover ecommerce
PREVIEW_SECRET
```

### Infrastructure Compose

```text
POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_VERSION
KEYCLOAK_HOSTNAME, KEYCLOAK_DB_*, KEYCLOAK_ADMIN_USERNAME, KEYCLOAK_ADMIN_PASSWORD, KEYCLOAK_VERSION
TRAEFIK_ACME_EMAIL
```

Core and Vendure and Keycloak typically share the **same Postgres instance** with **different database names** (e.g. `adohi_platform` vs Vendure `DB_NAME` vs Keycloak `KEYCLOAK_DB_NAME`). ❓ exact live DB names on the host were not queried.

---

## 20. External Integrations

```text
Adohi Frontend
 ├── NestJS Core (BFF /api/v1)
 └── (fixtures only) in-browser mocks

NestJS Core
 ├── Keycloak (OIDC discovery, token, JWKS, end_session)
 ├── Vendure Shop + Admin GraphQL
 ├── Payload REST (API key)
 ├── Postgres adohi_platform
 └── NATS (optional)

Vendure
 ├── Postgres (commerce schema)
 ├── Dummy payment handler
 ├── File assets (static/assets)
 ├── Email plugin (devMode files)
 ├── Keycloak plugin (optional)
 └── HMAC → Core events

Payload
 ├── Postgres (CMS + leftover ecommerce)
 ├── Local media disk
 ├── Stripe plugin (leftover)
 └── Keycloak endpoints (Payload admin)

Infrastructure
 ├── Traefik + Let's Encrypt
 ├── Keycloak
 ├── Redis (no Core consumer found)
 └── NATS JetStream
```

**Not connected from Adohi product path:** Stripe (except leftover Payload), Medusa, Typesense/Elastic from Vendure sample compose, Cerbos, Temporal.

---

## 21. Important Architectural Decisions

| Decision | Status | Evidence |
| --- | --- | --- |
| NestJS sits in front of commerce/CMS so the browser sees one Adohi API | **documented + implemented** | `docs/architecture.md`, BFF + Core modules |
| Vendure is the commerce engine; Core does not own product/order tables | **documented + implemented** | adapter + `DATABASE-OWNERSHIP.md` |
| Payload is CMS, not catalog | **documented**; **implementation mixed** | Core uses Articles; Payload ecommerce plugin still on | 
| Space ≠ Vendure Channel ≠ Store | **documented + implemented** | default channel bind; `CommerceStore` |
| Adohi ids are `external_references.id` | **documented + implemented** | commerce.service mapping |
| Same Keycloak identity, different Space roles (buyer vs seller) | **documented + implemented** | capability-map BUSINESS extras |
| Checkout must not depend on NATS | **documented + implemented** | `OutboxService` |
| Return **policy** in Core; refund **mechanics** in Vendure | **documented + implemented** | policies + AdminRefund |
| Dummy payments this phase | **implemented** | `dummyPaymentHandler` |
| Medusa is leftover | **documented** | `NESTJS_CORE_FOUNDATION.md`, no imports |
| Why NestJS exists | **documented** | tenancy, authz, translation, tools | `NESTJS_CORE_FOUNDATION.md` is **stale** on “no commerce integration” |
| Why not browser→Vendure | **documented + implemented** | no frontend GraphQL |
| Keycloak `sub` ≠ principal id | **documented + implemented** | `identity_references` |
| In-process PDP instead of Cerbos | **implemented**; Cerbos **planned** | `AUTHORIZATION.md`, `InProcessCapabilityPolicy` |

---

## 22. Current State vs Intended State

| Capability | Intended | Actually implemented | Evidence | Gap |
| --- | --- | --- | --- | --- |
| Adohi UI → Core only | Yes | Yes | BFF + client | — |
| Core → Vendure GraphQL | Yes | Yes | VendureAdapter | Live E2E depends on env |
| Core → Payload REST | Yes | Yes | PayloadContentProvider | Pages write ACL may block service |
| Tools in Core DB | Yes | Yes | ToolsModule | — |
| Keycloak for Adohi users | Yes | Yes | AuthController | ❓ live client config not verified |
| Vendure Keycloak shop/admin | progress.md | Plugin **conditional** | `keycloakPlugin()` | Often unregistered without secrets |
| Event bridge all commerce events | Docs list payment/refund | Only 4 EventBus types | plugin vs commerce-integration.md | Docs overclaim |
| Per-seller Vendure channel | Some essays | **Not** auto-created | architecture.md | Multi-seller isolation limited to Space + refs |
| Real PSP | Later | Dummy only | vendure-config | No card payments |
| Notifications inbox | Product overview | Live empty UI | PersonalPages | Not built |
| Search service | Product overview | Client filter | AppProvider | No API |
| Affiliates / ads / analytics | Overview | Fixture UI | CompletePages / toasts | Not implemented |
| NestJS “does not add commerce” | `NESTJS_CORE_FOUNDATION.md` | Core **does** wrap commerce | CommerceModule | Doc stale |
| Frontend mock-only | Same doc | Live mode default | `.env.example` | Doc stale |
| `progress.md` Traefik Adohi→storefront | Then | Traefik → :3010 | payload.yml | Stale ops note |
| Payload = CMS only | architecture.md | Ecommerce plugin still live | plugins/index.ts | Dual commerce engines in Payload process |
| MCP content | package.json | Not in payload.config plugins | | Unused dep |
| Redis cache | Compose | Unused by Core | no redis import | Infra unused |
| Cerbos | Future | In-process policy | | Planned |
| Ledger / commission / payout | architecture.md | Not present | | Planned |
| Medusa as commerce | old project-report | Unused | no imports | Leftover tree |
| `docs/decisions.md`, `docs/testing.md` | ADRs/tests | Empty files | | Unwritten |

---

## 23. Known Gaps / Risks / Technical Debt

1. **Two Keycloak integration stories** (Core vs Vendure vs Payload) — easy to configure the wrong client.
2. **Two catalogs** (Vendure vs Payload ecommerce) in one repo; only Vendure is Adohi.
3. **Two UIs** named Adohi (`frontend/adohi` vs leftover storefront host confusion in old notes).
4. **Dummy payments** — checkout is real against Vendure but not a PSP.
5. **Event bridge** fire-and-forget `fetch` with no retry in Vendure; payment/refund events missing.
6. **Unconfigured providers** fail closed or empty — easy to think “no products” is a catalog bug.
7. **Seller = default channel** — all sellers share `__default_channel__` unless manually bound otherwise.
8. **Search and notifications** look real in fixtures, empty or local in live.
9. **No CI**; tests exist but are not gated in GitHub Actions.
10. **Payload media on local disk**; **Core/Vendure Postgres** on Compose volume (durable); app deploys are host processes.
11. **Email plugin** still points at `localhost:8080` in Vendure config.
12. **Asset URL prefix** production fallback `https://www.my-shop.com/assets/` is scaffold leftover.
13. **Entitlement.grant** has no HTTP API.
14. **`/commerce/categories` is an alias**, not a facet tree.
15. **Medusa tree + backups** add cognitive load.
16. **Foundation vs live dual UI** — many pages branch on `dataMode`; regressions if live misses a branch.
17. **Promote vs Promotions** naming: `/promote` is ads (stub); `/promotions` is Vendure coupons (live).

---

## 24. Developer Change Guide

```text
If you need to change authentication (Adohi app):
Start here:
- frontend/adohi/src/app/auth/login/route.ts
- frontend/adohi/src/app/auth/callback/route.ts
- platform-core/src/identity/auth.controller.ts
Then inspect:
- platform-core/src/identity/identity-provider/keycloak-oidc.client.ts
- platform-core/src/identity/auth.guard.ts
- platform-core/src/identity/session-cookie.ts
- platform-core/src/identity/session.service.ts
Do not confuse with vendure Keycloak plugin or payload/src/endpoints/auth/keycloak.ts.

If you need to change authorization / roles:
Start here:
- platform-core/src/authorization/capability-map.ts
- platform-core/src/memberships/role.rules.ts
- platform-core/src/authorization/capability.guard.ts
- platform-core/src/authorization/in-process.policy.ts
Then inspect:
- platform-core/src/spaces/context.service.ts
- platform-core/src/memberships/memberships.service.ts
- platform-core/src/relationships/relationships.service.ts
- docs/adohi/space-authorization.md
- docs/RELATIONSHIPS.md

If you need to change Spaces / tenancy:
Start here:
- platform-core/src/spaces/spaces.service.ts
- platform-core/src/spaces/context.guard.ts
- frontend/adohi/src/services/context/space-presentation.ts

If you need to change products / catalog:
Start here:
- frontend/adohi/src/features/commerce/LiveCommerce.tsx
- frontend/adohi/src/repositories/commerce.ts
- platform-core/src/commerce/commerce.controller.ts
- platform-core/src/commerce/commerce.service.ts
Then inspect:
- platform-core/src/commerce/vendure/vendure.adapter.ts
- platform-core/src/commerce/vendure/operations.ts
Vendure Admin/Dashboard for merchandising not exposed in Adohi UI.

If you need to change cart / checkout:
Start here:
- frontend/adohi/src/features/commerce/LiveCommerce.tsx (LiveCartPage, LiveCheckoutPage)
- platform-core/src/commerce/commerce.service.ts (checkout, loadSession)
- platform-core/src/commerce/vendure/operations.ts (Shop* mutations)
Then inspect:
- vendure/apps/server/src/vendure-config.ts (dummyPaymentHandler)
- commerce_sessions entity

If you need to change orders / fulfill / returns:
Start here:
- CommerceController seller/orders + returns
- vendure.adapter.ts AdminFulfill / AdminRefund
- commerce_policies for return policy text

If you need to change Vendure itself (channels, shipping methods, tax):
Start here:
- vendure/apps/server/src/vendure-config.ts
- Vendure Dashboard (operator)
Then update GraphQL in operations.ts / adapter if the schema usage changes.

If you need to change commerce events:
Start here:
- vendure/apps/server/src/plugins/adhoi-bridge/adhoi-bridge.plugin.ts
- platform-core/src/commerce/commerce.controller.ts POST events
- platform-core/src/commerce/outbox.service.ts

If you need to change content / publishing:
Start here:
- frontend/adohi/src/repositories/tools.ts (content helpers)
- platform-core/src/content/content.service.ts
- platform-core/src/content/payload-content.provider.ts
- payload/src/collections/Articles/
- payload/src/collections/ContentScopes.ts

If you need to change collections (user saved groups):
Start here:
- frontend/adohi/src/features/tools/ToolPages.tsx
- platform-core/src/tools/tools.controller.ts
- platform-core/src/tools/persistence/collection.entity.ts
Do not edit Vendure collections unless you mean catalog merchandising.

If you need to change saved items / capture:
Start here:
- tools.service.ts capture()
- POST /commerce/products/:id/save

If you need to change decisions / compare:
Start here:
- tools decision* entities + ToolsController
- LiveCommerce compare → decisionRepository

If you need to change frontend navigation / shell:
Start here:
- frontend/adohi/src/components/shell/AppShell.tsx
- frontend/adohi/src/lib/nav.ts
- frontend/adohi/src/services/context/space-presentation.ts
- frontend/adohi/src/config/capabilities.ts (fixture nav)

If you need to change the BFF / cookies:
Start here:
- frontend/adohi/src/app/api/v1/[...path]/route.ts
- frontend/adohi/src/config/runtime.ts
- frontend/adohi/src/middleware.ts

If you need to change Traefik / hosts:
Start here:
- infrastructure/traefik/dynamic/payload.yml
- infrastructure/traefik/compose.yaml
- infrastructure/compose.yaml

If you need to change Medusa:
You are not on the Adohi product path. Confirm with the team before spending time in medusa/.
```

---

## 25. Important Files Reference

### Frontend

```text
frontend/adohi/src/app/api/v1/[...path]/route.ts
Purpose: Same-origin BFF proxy to Core /api/v1
Why it matters: Session cookie rewrite; only browser→Core hop
Depends on: ADOHI_CORE_URL, adohi_session
Used by: src/services/api/client.ts

frontend/adohi/src/services/api/client.ts
Purpose: Browser REST client
Why it matters: correlation + space headers
Depends on: /api/v1
Used by: repositories/*

frontend/adohi/src/repositories/commerce.ts
Purpose: All live commerce calls
Why it matters: Maps UI to Core commerce routes
Depends on: client.ts, types.ts
Used by: LiveCommerce.tsx

frontend/adohi/src/repositories/tools.ts
Purpose: Tools + content + spaces + invitations
Why it matters: Adohi-native features
Depends on: client.ts
Used by: ToolPages, AppProvider live workspace

frontend/adohi/src/features/commerce/LiveCommerce.tsx
Purpose: Live PDP, discover, cart, checkout, seller pages
Why it matters: Buyer/seller UX bound to Core
Depends on: commerce.ts, tools.ts
Used by: app/(app) route pages

frontend/adohi/src/context/AppProvider.tsx
Purpose: App state, live vs fixtures, search, toasts
Why it matters: Dual-mode branching
Depends on: fixtures, mock adapters, live hooks
Used by: entire shell

frontend/adohi/src/middleware.ts
Purpose: Cookie gate for live mode
Why it matters: Auth required routes
Depends on: adohi_session
Used by: Next.js

frontend/adohi/src/app/auth/login/route.ts
frontend/adohi/src/app/auth/callback/route.ts
frontend/adohi/src/app/auth/logout/route.ts
Purpose: OIDC redirect and session handoff
Why it matters: Completes Core login in the browser origin
Depends on: CORE_PUBLIC_URL, ADOHI_CORE_URL
Used by: LoginPage, middleware redirects

frontend/adohi/src/components/shell/AppShell.tsx
Purpose: Navigation chrome
Why it matters: Primary IA
Depends on: space-presentation, capabilities
Used by: (app)/layout.tsx
```

### Backend / NestJS

```text
platform-core/src/main.ts
Purpose: Bootstrap listen 0.0.0.0
Why it matters: Process entry
Depends on: AppModule
Used by: npm start

platform-core/src/app.module.ts
Purpose: Module graph + global guards/filter
Why it matters: Composition root
Depends on: all feature modules
Used by: main.ts

platform-core/src/common/http-app.ts
Purpose: Global prefix and ValidationPipe
Why it matters: Which paths are unversioned
Depends on: Express
Used by: main.ts

platform-core/src/identity/auth.controller.ts
Purpose: Keycloak start/callback, handoff, logout, dev session
Why it matters: Login implementation
Depends on: OIDC client, SessionService, IdentityService
Used by: frontend auth routes

platform-core/src/identity/auth.guard.ts
Purpose: Bearer JWT or session cookie
Why it matters: Every non-@Public route
Depends on: IdentityService, SessionService
Used by: APP_GUARD

platform-core/src/identity/identity.service.ts
Purpose: Map Keycloak sub → Principal; provision
Why it matters: User source of truth
Depends on: TypeORM principals
Used by: AuthController, AuthGuard

platform-core/src/authorization/capability-map.ts
Purpose: Role → capabilities; seller extras
Why it matters: Who can sell
Depends on: enums.ts
Used by: ContextService

platform-core/src/commerce/commerce.service.ts
Purpose: Adohi commerce facade
Why it matters: Sessions, refs, checkout, save, webhooks
Depends on: CommerceProvider, ToolsService, OutboxService
Used by: CommerceController

platform-core/src/commerce/vendure/vendure.adapter.ts
Purpose: GraphQL operations → provider interface
Why it matters: Only Vendure client
Depends on: graphql-client.ts, operations.ts
Used by: CommerceModule factory

platform-core/src/content/payload-content.provider.ts
Purpose: Payload REST adapter
Why it matters: Only Payload client in Core
Depends on: PAYLOAD_API_URL, PAYLOAD_SERVICE_TOKEN
Used by: ContentModule factory

platform-core/src/tools/tools.service.ts
Purpose: All tools CRUD
Why it matters: Adohi-specific data
Depends on: tool entities
Used by: ToolsController, CommerceService.saveProduct

platform-core/src/external-references/external-references.service.ts
Purpose: UUID ↔ provider ids
Why it matters: Canonical Adohi ids
Depends on: ExternalReferenceEntity
Used by: commerce + content

platform-core/src/commerce/outbox.service.ts
Purpose: Durable events + optional NATS
Why it matters: Downstream hooks
Depends on: outbox_events, NATS_URL
Used by: CommerceService
```

### Vendure

```text
vendure/apps/server/src/vendure-config.ts
Purpose: Engine config, plugins, dummy payments
Why it matters: Runtime commerce behavior
Depends on: env
Used by: index.ts bootstrap

vendure/apps/server/src/plugins/adhoi-bridge/adhoi-bridge.plugin.ts
Purpose: HMAC events to Core
Why it matters: Only custom in-repo plugin
Depends on: EventBus, ADOHI_* env
Used by: vendure-config plugins array

vendure/apps/server/src/index.ts
Purpose: API process
vendure/apps/server/src/index-worker.ts
Purpose: Job queue worker
```

### Payload

```text
payload/src/payload.config.ts
Purpose: CMS config
Why it matters: Collections + plugins
Depends on: DATABASE_URL, PAYLOAD_SECRET
Used by: Next/Payload process

payload/src/collections/ContentScopes.ts
Purpose: Space/brand content isolation
Why it matters: Core ensureScope
Depends on: adminOrService
Used by: PayloadContentProvider

payload/src/collections/Articles/
Purpose: Primary Adohi documents
Why it matters: Draft/publish
Depends on: contentScope fields
Used by: Core adapter

payload/src/plugins/index.ts
Purpose: SEO, forms, ecommerce+Stripe
Why it matters: Leftover ecommerce still on
Depends on: Stripe env
Used by: payload.config.ts
```

### Authentication

```text
platform-core/src/identity/identity-provider/keycloak-oidc.client.ts
Purpose: Authorization URL, code exchange, id_token verify
platform-core/src/identity/identity-provider/oidc-jwt.identity-provider.ts
Purpose: API Bearer JWT via JWKS
platform-core/src/identity/session-cookie.ts
Purpose: Cookie name adohi_core_session + HMAC
frontend/adohi/src/config/runtime.ts
Purpose: adohi_session / adohi_space names
```

### Database

```text
platform-core/src/common/database/entities.ts
Purpose: TypeORM entity registry
platform-core/src/common/database/data-source.ts
Purpose: CLI migrations
platform-core/src/migrations/1767040000000-InitialFoundation.ts
platform-core/src/migrations/1767041000000-SessionsAndOidcLogin.ts
platform-core/src/migrations/1767042000000-ContentAndTools.ts
platform-core/src/migrations/1767043000000-SessionHandoffAndReturnTo.ts
platform-core/src/migrations/1767044000000-CommerceFoundation.ts
```

### Infrastructure

```text
infrastructure/compose.yaml
Purpose: Postgres, Redis, Keycloak, NATS
infrastructure/traefik/compose.yaml
Purpose: Reverse proxy
infrastructure/traefik/dynamic/payload.yml
Purpose: Host → port map (authoritative for public URLs)
```

### Testing

```text
platform-core/test/api/commerce.api.spec.ts
platform-core/test/api/tools-and-content.api.spec.ts
platform-core/test/api/auth-session.api.spec.ts
platform-core/test/api/security.api.spec.ts
frontend/adohi/e2e/journeys/commerce-live.spec.ts
frontend/adohi/e2e/journeys/auth-and-tools.spec.ts
payload/tests/int/api.int.spec.ts
```

### Configuration

```text
platform-core/.env.example
frontend/adohi/.env.example
vendure/apps/server/.env.example
payload/.env.example
```

### Documentation (existing; mixed freshness)

```text
docs/architecture.md                 Canonical intended topology (mostly matches code)
docs/commerce-integration.md        Accurate except payment/refund bridge events
docs/DATABASE-OWNERSHIP.md          Matches Core tables
docs/AUTHORIZATION.md               Capability model
docs/KEYCLOAK-INTEGRATION.md        Core OIDC
docs/adohi/frontend-integration.md    BFF/session
docs/NESTJS_CORE_FOUNDATION.md        STALE vs current Core
progress.md                         STALE Traefik/Adohi host mapping
docs/project-report.md              Medusa-era
```

---

## 26. Glossary

| Term | Meaning in this repo |
| --- | --- |
| **Adohi UI** | `frontend/adohi` Next.js app on :3010 |
| **Platform Core / NestJS Core** | `platform-core` |
| **Space** | Adohi membership context (`spaces` table), not a Vendure channel |
| **CommerceStore** | Core row binding a Business Space to a Vendure channel token |
| **Principal** | Adohi user row; mapped from Keycloak `sub` |
| **Capability** | String permission (`commerce.enabled`, `tools.manage`, …) |
| **ExternalReference** | Core UUID pointing at Vendure/Payload ids |
| **Adohi Collection** | User grouping of saved items (Core) |
| **Vendure Collection** | Catalog merchandising |
| **Capture** | Save an object into `saved_items` |
| **Decision** | Compare/select workflow (Core tools) |
| **Handoff** | One-time token moving Core session cookie to the frontend origin |
| **BFF** | Next.js `app/api/v1/[...path]` proxy |
| **Fixtures mode** | Frontend demo using `src/fixtures/ama.ts` |
| **Live mode** | Frontend talks to Core |
| **Promote** | Ad-campaign UI (stub) |
| **Promotions** | Vendure coupons wrapped by Core |
| **AdohiBridge** | Vendure plugin posting HMAC events (folder spelling `adhoi`) |
| **Medusa tree** | Leftover commerce starter, not in the live Adohi path |

---

*End of as-is audit. Prefer this file over older foundation/progress notes when they disagree with `platform-core/src`, `frontend/adohi/src`, `vendure/apps/server/src`, `payload/src`, or `infrastructure/traefik/dynamic/payload.yml`.*
