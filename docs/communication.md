# Payload Engine + Core Tools — Communication Step

This document records the foundation pass that connected Payload to NestJS Platform Core and added Adohi-owned personal tools. It is the communication contract for this step. It contains no secrets.

Payload answers “what is this content?” NestJS answers “what is the user doing with it?” Next.js is not wired in this step.

Related contracts: `docs/integrations/payload.md`, `docs/architecture/adhoi-api.md`, `docs/API.md`, `docs/DOMAIN-MODEL.md`, `docs/DATABASE-OWNERSHIP.md`, `docs/AUTHORIZATION.md`.

## Systems that communicate

```text
Next.js Adohi UI
        │
        ▼
Adohi API  /api/v1     https://core.adohi.benuel.dedyn.io
        │
        ▼
NestJS Platform Core
   ├── Principal, ActiveContext, Capability
   ├── Capture, Organize, Plan, Decide, Remember, Share
   └── ContentService
            │
            │ HTTP REST + service credential + content-scope filter
            ▼
Payload CMS            https://payload.emma.benuel.dedyn.io
```

| Pair | Relationship |
| --- | --- |
| Payload ↔ NestJS | Defined integration. NestJS is the control plane. Payload is the content authority. NestJS never copies Payload’s content database. |
| Next.js ↔ Payload | **Not coupled.** The path is Next.js → Adohi API → NestJS → Payload adapter. See `docs/adohi/frontend-integration.md`. |
| Payload Admin | Editorial operators only. Everyday users do not work in Payload. |

Payload users are not Adohi Principals. Keycloak `sub` is not a Payload document id. Adohi `Space.id` is not a Payload tenant id.

## What this step added

### Payload as content engine

- Collection `content-scopes`: Payload-owned id, `label`, `kind` (`brand` \| `space`), optional `adohiBrandId` / `adohiSpaceId` as metadata only.
- Collection `articles`: title, slug, lexical/layout body, hero, `contentScope`, SEO, drafts and versions, optional `editorialState` (`draft` \| `review` \| `published`).
- `contentScope` on existing Pages and Media. Media stays on local disk (`public/media`).
- Quote and Embed blocks. Ecommerce collections were left untouched.
- Users gained a `service` role and API keys so NestJS can call Payload REST.

### NestJS content adapter

- Port `ContentProvider` (`CONTENT_PROVIDER`).
- `PayloadContentProvider` talks HTTP only (`PAYLOAD_API_URL` + `PAYLOAD_SERVICE_TOKEN`).
- Tests use `InMemoryContentProvider`. Production without credentials uses `UnconfiguredContentProvider`.
- `ContentService` resolves ActiveContext, checks capability, JIT-creates a content scope, calls the adapter, upserts `ExternalReference`, writes `AuditEvent`.
- Adohi content id is the ExternalReference id. Payload document ids stay behind the adapter.

### Personal tools (Adohi tables)

One object model, not six mini-apps: `saved_items`, `collections` + `collection_members`, `lists` + `list_items`, `plans` + `tasks` + `reminders`, `decisions` + candidates + criteria, `notes`, `owned_items`, `shares`, `object_links`.

Today / Upcoming is a query over tasks and reminders with dates. It is not a table.

### Capabilities (space-scoped)

| Key | OWNER / ADMIN | MEMBER |
| --- | --- | --- |
| `content.view` | yes | yes |
| `content.manage` | yes | no |
| `content.publish` | yes | no |
| `tools.manage` | yes | yes |
| `share.create` | yes | yes |

## Payload ↔ NestJS

NestJS remains the Platform Control Plane. It determines Principal, Account, Brand, Space, Membership, role, capability, entitlement, and policy. When a content operation is needed, NestJS calls Payload through `ContentService` → `PayloadContentProvider`. It does not use Payload Local API (separate process). It does not store page body, blocks, or media bytes.

```text
Keycloak → IdentityReference → Principal → ActiveContext
  → CapabilityGuard
  → ContentService
  → Payload REST (users API-Key)
  → always filtered by mapped content-scope id
```

The service credential is **not** user authorization.

1. NestJS CapabilityGuard decides ALLOW / DENY.
2. The adapter always includes the mapped `content-scopes` id.
3. `ensureScope` is the only trusted bootstrap. User CRUD never omits the scope filter.

On first content operation for a Space, NestJS creates (or reuses) a Payload `content-scopes` row and stores:

```text
ExternalReference
  ownerType     = Space | Brand
  ownerId       = Adohi UUID
  provider      = payload
  externalType  = content_scope
  externalId    = Payload content-scopes id
```

Content documents map the same way with `externalType = document`. Responses are Adohi-shaped (`id`, `type`, `title`, `space`, `state`, `capabilities`). Raw Payload documents are never returned.

Payload owns `_status`, versions, and `editorialState`. NestJS `GET /api/v1/content/:id/preview` reads the draft through the adapter. NestJS does not keep a second publishing state.

Env placeholders only (no secrets in git): `PAYLOAD_API_URL`, `PAYLOAD_SERVICE_TOKEN` in `platform-core/.env.example` and `payload/.env.example`.

## Payload ↔ Next.js

The Next.js frontend is the future Adohi user experience. It must not import the Payload SDK, hold Payload admin credentials, or call Payload REST/GraphQL.

`frontend/adohi` now uses a same-origin BFF. Authenticated live mode loads Principal, Space, tools, and content through NestJS. Fixture mode remains for visual QA.

```text
Next.js → Adohi API → NestJS (context + authorization) → tools and ContentService → Payload
```

Users interact with Adohi. They do not choose Payload, Vendure, or Keycloak for everyday work.

## Adohi API added in this step

Auth is the existing Bearer token or `adohi_core_session` cookie. Space comes from ActiveContext / `X-Adohi-Space-Id`. Controllers read `req.principal` and `req.authz` only.

| Surface | Paths |
| --- | --- |
| Capture | `POST/GET /api/v1/capture`, `GET/PATCH /api/v1/saved/:id` |
| Organize | `POST/GET /api/v1/collections` + members, `POST/GET /api/v1/lists` + items |
| Plan | `POST/GET /api/v1/plans`, `POST/GET /api/v1/tasks`, `POST/GET /api/v1/reminders`, `GET /api/v1/today` |
| Decide | `POST/GET /api/v1/decisions` + candidates/criteria |
| Remember | `POST/GET /api/v1/notes`, `POST/GET /api/v1/owned-items` |
| Share | `POST/GET /api/v1/shares`, public `GET /api/v1/shares/:token` |
| Content | `POST/GET /api/v1/content`, `GET/PATCH /api/v1/content/:id`, publish, unpublish, preview |

Capture is idempotent on Space + source + external id when an external id is present. A collection or decision candidate may hold a saved item or an ExternalReference. A personal note is not a Payload article.

Route details: `docs/API.md`.

## Isolation and tests

- Unauthenticated tools and content return 401.
- Alice cannot read Bob’s Space tools or content by forging ids.
- `MEMBER` cannot publish (`content.publish` → FORBIDDEN).
- Share tokens are unlisted; they do not grant Space membership.
- Payload: article draft → publish → unpublish with versions; two content-scopes cannot see each other’s drafts; media can attach to a scope.
- Live NestJS → Payload is opt-in (`PAYLOAD_LIVE_TEST`). Default tests use the in-memory content provider.

Do not log tokens.

## Hosts

| Surface | URL |
| --- | --- |
| Adohi API | `https://core.adohi.benuel.dedyn.io` |
| Payload Admin | `https://payload.emma.benuel.dedyn.io` |

No new Docker network or containers. Do not expose Payload REST as the public Adohi API.

## Explicitly out of this step

Vendure / commerce logic, Payload storefront rewrite, OpenAPI / Swagger, NATS / outbox, Temporal, search, AI, S3, `@payloadcms/plugin-multi-tenant`, NestJS copies of Page / Article / Media tables, equating `Space.id` with a Payload tenant id. Next.js Adohi UI wiring is in `docs/adohi/frontend-integration.md`.

Events remain `AuditEvent` only.
