# Adohi — Project overview

Adohi is a multi-context platform (personal / business Spaces). The **product UI is Next.js**. The **platform is NestJS** (`platform-core`). Commerce is **Vendure**. CMS is **Payload**. Login is **Keycloak**.

The browser never calls Vendure or Payload. Next.js talks only to NestJS. NestJS translates Adohi REST into Vendure GraphQL and Payload REST.

```text
Next.js UI (:3010)
    │  /api/v1  +  /auth/*
    ▼
NestJS Platform Core (:3020)
    ├── Postgres  adohi_platform   (users, Spaces, tools, refs, sessions)
    ├── Keycloak                  (passwords / OIDC)
    ├── Vendure GraphQL (:3040)  (products, cart, orders)
    └── Payload REST (:3000)     (articles, drafts)
```

---

## NestJS Platform Core

`platform-core` is a NestJS 11 modular monolith. Global prefix: `/api/v1`.

It owns:

- **Who you are** — Principal (not the Keycloak `sub`)
- **Where you are** — Account → Brand → Space
- **What you may do** — membership, roles (`OWNER` / `ADMIN` / `MEMBER`), capabilities
- **Adohi tools** — saved items, collections, plans, decisions, notes, shares (stored here)
- **Facades** — commerce and content APIs that wrap engines

It does **not** store product rows, order rows, or article bodies. Those stay in Vendure and Payload. Core stores **pointers** in `external_references`.

Typical request:

```text
HTTP → AuthGuard (cookie or Bearer JWT)
     → ContextGuard (X-Adohi-Space-Id)
     → CapabilityGuard (@RequireCapability)
     → Controller → Service → adapter or local Postgres
```

Controllers the frontend uses: `/me`, `/spaces`, `/commerce/*`, `/content`, `/capture`, `/collections`, `/plans`, `/decisions`, `/shares`, …

---

## Database relations

**Three databases, one owner each.** Core never writes Vendure/Payload tables.

```text
Keycloak          Core Postgres (adohi_platform)           Vendure DB        Payload DB
────────          ────────────────────────────────          ──────────        ──────────
user.sub  ──1:1── identity_references.subject
                       │
                       ▼
                  principals ──┬── memberships ── spaces ── accounts
                               │                     │
                               │                     ├── commerce_stores (1 per Business Space)
                               │                     └── content scope (id stored as ref)
                               ├── application_sessions
                               ├── commerce_sessions (shop token per principal+space)
                               └── tools (saved_items, collections, plans, …)

external_references
  provider=vendure | payload
  external_id = engine’s id
  id          = Adohi UUID the frontend sees
```

Core graph (logical FKs; most are UUID columns, not TypeORM relations):

```text
principals 1──* identity_references     (provider + subject unique)
principals 1──* memberships  *──1 spaces
accounts   1──* spaces
brands     1──* spaces
memberships 1──* role_bindings → OWNER | ADMIN | MEMBER
spaces     1──1 commerce_stores          (seller store → Vendure channel token)
principals + spaces 1──1 commerce_sessions (Shop API bearer + active order code)
```

Tools rows (`saved_items`, `collections`, …) belong to a Space (and usually a Principal). They may point at a product via `external_references`, but the product itself lives in Vendure.

---

## Authentication

1. Next.js `GET /auth/login` redirects to Core `GET /auth/keycloak`.
2. Core starts OIDC **authorization code + PKCE** against Keycloak.
3. Core `GET /auth/keycloak/callback` exchanges the code, verifies the **id_token** (JWKS), and maps `sub` → Principal (`identity_references`). First login **provisions** Account + Space + OWNER membership.
4. Core creates a DB session and an HMAC-signed cookie `adohi_core_session`.
5. Core redirects to Next.js `/auth/callback?handoff=…`. Next.js `POST`s the handoff to Core and sets httpOnly **`adohi_session`** (same value, frontend origin).
6. Later API calls: Next BFF copies `adohi_session` → `adohi_core_session`. Optional `Authorization: Bearer` (Keycloak JWT) is also accepted by `AuthGuard`.

Authorization is **not** in Next.js. After auth, Core loads membership in the Space from `X-Adohi-Space-Id` and checks capabilities. Seller APIs require a **BUSINESS** Space plus OWNER/ADMIN.

Dev-only: `POST /auth/dev/session` when `AUTH_MODE=dev`.

---

## How NestJS exposes Vendure and Payload to Next.js

Next.js does not know GraphQL or Payload. Repositories call Adohi JSON:

| Frontend call | NestJS | Engine |
| --- | --- | --- |
| `GET /api/v1/commerce/products` | `CommerceController` → `VendureAdapter` | Shop `products` query |
| `POST /api/v1/commerce/cart/items` | load `commerce_sessions` → Shop mutation | Vendure cart |
| `POST /api/v1/commerce/checkout` | customer, address, shipping, dummy payment | Vendure order |
| `GET/POST /api/v1/commerce/seller/...` | Admin GraphQL (superadmin) | Vendure catalog/orders |
| `GET/POST /api/v1/content` | `ContentController` → `PayloadContentProvider` | `/api/articles`, `/api/content-scopes` |

**Next.js hop:** `fetch("/api/v1/...")` → `app/api/v1/[...path]/route.ts` → `ADOHI_CORE_URL`.

**Vendure adapter:** `POST` GraphQL. Shop token stays in Core. Product/order ids in JSON are Core `external_references.id`, not Vendure ids.

**Payload adapter:** `Authorization: users API-Key …`. Create draft, PATCH publish. Document body stays in Payload; Core returns an Adohi content id.

If Vendure or Payload env is missing, Core uses an unconfigured provider (empty/fail) instead of calling the engine.

---

## Next.js frontend (short)

`frontend/adohi` is the only product UI. Live mode (`NEXT_PUBLIC_ADOHI_DATA_MODE=live`) uses Core. Fixtures mode is an offline demo and does not need NestJS.

Files: `src/services/api/client.ts`, `src/repositories/commerce.ts`, `src/repositories/tools.ts`, `src/app/api/v1/[...path]/route.ts`, `src/app/auth/*`.
