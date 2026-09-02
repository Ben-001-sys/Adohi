# Platform Core API

Versioned JSON API for Adohi Platform Core.

Base path: `/api/v1`

Operational and browser-auth routes are unversioned: `/health`, `/ready`, `/version`, `/auth/*`.

The API represents Adohi concepts. It is not bound to a specific React screen.

## Conventions

- JSON request and response bodies
- Explicit DTOs, never raw ORM entities
- IDs are UUIDv7 strings
- Auth: `Authorization: Bearer <token>` **or** the `adohi_core_session` cookie
- Optional Space hint: `X-Adohi-Space-Id`
- Correlation: `X-Correlation-Id` accepted or generated and always returned

Dev/test tokens: `Authorization: Bearer dev:<principalId>` when `AUTH_MODE=dev`.

Browser login (Keycloak) is documented in `docs/KEYCLOAK-INTEGRATION.md`. Controllers read `req.principal` only.

## Error model

```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "Not allowed to perform this action",
    "details": {}
  },
  "correlationId": "..."
}
```

Codes:

- `UNAUTHENTICATED`
- `FORBIDDEN`
- `NOT_FOUND`
- `INVALID_CONTEXT`
- `INVALID_STATE`
- `VALIDATION_ERROR`
- `CONFLICT`
- `UNPROCESSABLE`

Database errors and stack traces are not returned to clients.

## Operations

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | no | Process is alive |
| GET | `/ready` | no | Dependencies are available |
| GET | `/version` | no | Application version |

## Browser authentication

Unversioned. These routes start and finish Keycloak login and clear the Adohi session. They do not accept a Keycloak role mapping.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/auth/keycloak` | no | Start OIDC login (PKCE, state, nonce) and redirect to Keycloak. Optional `returnTo` must be an allowlisted frontend origin (`FRONTEND_PUBLIC_URL`). |
| GET | `/auth/keycloak/callback` | no | Validate state/nonce, exchange code, resolve Principal, set session cookie. When `returnTo` is present, redirect there with a one-time `handoff` token. |
| POST | `/auth/session/handoff` | no | Exchange a one-time handoff token for the Adohi session cookie. Used by the Next.js BFF. |
| POST | `/auth/dev/session` | no | Local/test only (`AUTH_MODE=dev`). Create a session for a development subject. Never enabled in production. |
| GET | `/auth/logout` | no | Clear Adohi session; redirect to Keycloak end-session when configured. Optional `returnTo` must be allowlisted. |
| POST | `/auth/logout` | no | Same as GET logout |

Production callback: `https://core.adohi.benuel.dedyn.io/auth/keycloak/callback`.

The browser session cookie stays on the Core host. Next.js obtains it through the handoff exchange and keeps its own HttpOnly session cookie. Controllers still accept `Authorization: Bearer` or `adohi_core_session`.

Invalid or missing `state` fails safely (no session). Disabled Principal is treated as unauthenticated.

## Identity and context

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/me` | Current Principal |
| GET | `/api/v1/me/context` | Current context, accessible accounts/spaces, capabilities, entitlements |
| PUT | `/api/v1/me/context` | Switch Space (`{ "spaceId" }`) |
| GET | `/api/v1/me/following` | Spaces the Principal follows |
| GET | `/api/v1/me/relationships` | Projected relationship facts (follow, membership, invitation, collaborator, customer, subscriber) |

`GET /api/v1/me/context` conceptual shape:

```json
{
  "principal": {},
  "accounts": [],
  "spaces": [],
  "activeContext": {
    "account": {},
    "brand": {},
    "space": {},
    "membership": {}
  },
  "roles": [],
  "capabilities": [],
  "entitlements": []
}
```

Space switch verifies `ACTIVE` membership and recomputes authorization context.

## Accounts

| Method | Path | Capability |
| --- | --- | --- |
| POST | `/api/v1/accounts` | authenticated |
| GET | `/api/v1/accounts` | authenticated (accessible only) |
| GET | `/api/v1/accounts/:id` | `account.manage` or owner |
| PATCH | `/api/v1/accounts/:id` | `account.manage` or owner |

## Brands

| Method | Path | Capability |
| --- | --- | --- |
| POST | `/api/v1/brands` | `brand.manage` |
| GET | `/api/v1/brands/:id` | authenticated |
| PATCH | `/api/v1/brands/:id` | `brand.manage` |

## Spaces

| Method | Path | Capability |
| --- | --- | --- |
| POST | `/api/v1/spaces` | authenticated (account owner or `account.manage`) |
| GET | `/api/v1/spaces` | authenticated (membership-visible) |
| GET | `/api/v1/spaces/directory` | public — `visibility=public` Spaces only, excluding Personal |
| GET | `/api/v1/spaces/:id/profile` | public — id or slug; private Spaces 404 unless the actor is a member |
| GET | `/api/v1/spaces/:id` | `space.view` |
| PATCH | `/api/v1/spaces/:id` | `space.manage` |

Creating a Space also creates the owner Membership and `OWNER` RoleBinding. Public profile omits account/brand ids and includes description, join policy, follow/member flags, published content, and public collections.

## Memberships and invitations

| Method | Path | Capability |
| --- | --- | --- |
| GET | `/api/v1/spaces/:id/members` | `space.members.view` |
| POST | `/api/v1/spaces/:id/invitations` | `space.members.manage` |
| GET | `/api/v1/spaces/:id/invitations` | `space.members.view` |
| GET | `/api/v1/invitations` | authenticated — invitee's invitations |
| GET | `/api/v1/invitations/:id` | public — email redacted; lazy-expires pending invitations |
| POST | `/api/v1/invitations/:id/accept` | invitee Principal |
| POST | `/api/v1/invitations/:id/decline` | invitee Principal |
| POST | `/api/v1/invitations/:id/resend` | `space.members.manage` |
| POST | `/api/v1/invitations/:id/cancel` | `space.members.manage` (revoke) |
| POST | `/api/v1/memberships/:id/suspend` | `space.members.manage` |
| POST | `/api/v1/memberships/:id/remove` | `space.members.manage` |
| POST | `/api/v1/spaces/:id/follow` | authenticated |
| POST | `/api/v1/spaces/:id/unfollow` | authenticated |
| POST | `/api/v1/spaces/:id/join` | authenticated — `anyone` or `approval_required` |
| POST | `/api/v1/spaces/:id/leave` | authenticated member (not last owner) |
| POST | `/api/v1/spaces/:id/subscribe` | authenticated — public/unlisted non-personal Space |
| POST | `/api/v1/spaces/:id/unsubscribe` | authenticated, idempotent |
| GET | `/api/v1/spaces/:id/relationship` | authenticated — projected facts; does not require membership |
| POST | `/api/v1/memberships/:id/approve` | `space.members.manage` — pending join only |
| GET | `/api/v1/me/following` | authenticated |
| GET | `/api/v1/me/collaborations` | authenticated |
| POST | `/api/v1/collections/:id/collaborators` | `tools.manage` in the collection's Space |

Follow is not membership. `approval_required` creates a PENDING membership with no role until approved. Relationships are documented in `docs/RELATIONSHIPS.md`.

## Roles

| Method | Path | Capability |
| --- | --- | --- |
| GET | `/api/v1/spaces/:id/role-bindings` | `space.members.view` |
| POST | `/api/v1/spaces/:id/role-bindings` | `space.members.manage` — ADMIN may grant MEMBER only; OWNER may grant ADMIN; OWNER cannot be assigned (use transfer) |
| POST | `/api/v1/spaces/:id/ownership` | OWNER — transfer ownership; previous owner becomes ADMIN |
| DELETE | `/api/v1/role-bindings/:id` | `space.members.manage` — ADMIN cannot remove OWNER or ADMIN roles |

`GET /api/v1/me/context` includes `relationship` (`OWNER` \| `ADMIN` \| `MEMBER` \| …) and ordered `roles`. Removing a membership sets status `REMOVED`, deletes that principal's role bindings in the Space, and does not delete follows, the Principal, or other Spaces. A later request with `X-Adohi-Space-Id` of the removed Space is `403 INVALID_CONTEXT`. Public profile remains available if the Space is public.

## Capabilities and entitlements

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/capabilities` | Registry list |
| GET | `/api/v1/me/capabilities` | Resolved for current context |
| GET | `/api/v1/me/entitlements` | Current entitlements |
| GET | `/api/v1/entitlements/resolve` | Resolve entitlement state for context |

## Configuration

| Method | Path | Capability |
| --- | --- | --- |
| GET | `/api/v1/configuration` | `space.view` or brand/account visibility |
| PUT | `/api/v1/configuration` | `configuration.manage` |

Query: `key`, `scopeType`, `scopeId`.

## Audit

| Method | Path | Capability |
| --- | --- | --- |
| GET | `/api/v1/audit-events` | `audit.view` |

Results are scoped to the caller's authorized Account/Space context.

## Capture and saved items

| Method | Path | Capability |
| --- | --- | --- |
| POST | `/api/v1/capture` | `tools.manage` |
| GET | `/api/v1/capture` | `tools.manage` |
| GET | `/api/v1/saved/:id` | `tools.manage` |
| PATCH | `/api/v1/saved/:id` | `tools.manage` |

Capture is the inbox. Classification can wait. Retries with the same Space + source + external id are idempotent.

## Organize

| Method | Path | Capability |
| --- | --- | --- |
| POST | `/api/v1/collections` | `tools.manage` |
| GET | `/api/v1/collections` | `tools.manage` |
| GET | `/api/v1/collections/:id` | `tools.manage` |
| PATCH | `/api/v1/collections/:id` | `tools.manage` — name and `visibility` (`private` \| `public`) |
| POST | `/api/v1/collections/:id/members` | `tools.manage` |
| DELETE | `/api/v1/collections/:id/members/:memberId` | `tools.manage` |
| POST | `/api/v1/lists` | `tools.manage` |
| GET | `/api/v1/lists` | `tools.manage` |
| GET | `/api/v1/lists/:id` | `tools.manage` |
| POST | `/api/v1/lists/:id/items` | `tools.manage` |
| PATCH | `/api/v1/lists/:id/items/:itemId` | `tools.manage` |

A collection may contain a saved item or an ExternalReference (for example a Payload document).

## Plan

| Method | Path | Capability |
| --- | --- | --- |
| POST | `/api/v1/plans` | `tools.manage` |
| GET | `/api/v1/plans` | `tools.manage` |
| GET | `/api/v1/plans/:id` | `tools.manage` |
| POST | `/api/v1/tasks` | `tools.manage` |
| GET | `/api/v1/tasks` | `tools.manage` |
| PATCH | `/api/v1/tasks/:id` | `tools.manage` |
| POST | `/api/v1/reminders` | `tools.manage` |
| GET | `/api/v1/reminders` | `tools.manage` |
| GET | `/api/v1/today` | `tools.manage` |

`GET /api/v1/today` is a projection over due tasks and reminders. It is not a separate store.

## Decide

| Method | Path | Capability |
| --- | --- | --- |
| POST | `/api/v1/decisions` | `tools.manage` |
| GET | `/api/v1/decisions` | `tools.manage` |
| GET | `/api/v1/decisions/:id` | `tools.manage` |
| POST | `/api/v1/decisions/:id/candidates` | `tools.manage` |
| POST | `/api/v1/decisions/:id/criteria` | `tools.manage` |

Candidates may reference a saved item or an ExternalReference.

## Remember, notes, share

| Method | Path | Capability |
| --- | --- | --- |
| POST | `/api/v1/notes` | `tools.manage` |
| GET | `/api/v1/notes` | `tools.manage` |
| POST | `/api/v1/owned-items` | `tools.manage` |
| GET | `/api/v1/owned-items` | `tools.manage` |
| POST | `/api/v1/shares` | `share.create` |
| GET | `/api/v1/shares` | `share.create` |
| GET | `/api/v1/shares/:token` | public (unlisted) |

`POST /api/v1/shares` with `targetType=space` creates an opaque `/shared/:token` that resolves to the public Space URL. Private and Personal Spaces 404.

A personal note is not a Payload article.

## Content

NestJS owns the Adohi content API. Payload owns the document. See `docs/integrations/payload.md`.

| Method | Path | Capability |
| --- | --- | --- |
| POST | `/api/v1/content` | `content.manage` |
| GET | `/api/v1/content` | `content.view` |
| GET | `/api/v1/content/:id` | `content.view` |
| PATCH | `/api/v1/content/:id` | `content.manage` |
| POST | `/api/v1/content/:id/publish` | `content.publish` |
| POST | `/api/v1/content/:id/unpublish` | `content.publish` |
| GET | `/api/v1/content/:id/preview` | `content.view` or `content.manage` |

Conceptual response:

```json
{
  "id": "...",
  "type": "article",
  "title": "...",
  "space": { "id": "...", "name": "..." },
  "state": "draft",
  "capabilities": { "edit": true, "publish": true }
}
```

Raw Payload documents are not returned.

## Commerce

Vendure remains the commerce authority. NestJS translates Shop/Admin GraphQL into Adohi DTOs. Product and order ids in these responses are Adohi `ExternalReference` UUIDs. OpenAPI: `GET /api/openapi.json`.

Buyer (catalog list/detail may be public; cart/checkout/orders need auth + `commerce.enabled`):

| Method | Path | Capability |
| --- | --- | --- |
| GET | `/api/v1/commerce/products` | public |
| GET | `/api/v1/commerce/products/:id` | public |
| GET | `/api/v1/commerce/collections` | public |
| GET | `/api/v1/commerce/categories` | public |
| GET | `/api/v1/commerce/cart` | `commerce.enabled` |
| POST | `/api/v1/commerce/cart/items` | `commerce.enabled` |
| PATCH | `/api/v1/commerce/cart/items/:lineId` | `commerce.enabled` |
| DELETE | `/api/v1/commerce/cart/items/:lineId` | `commerce.enabled` |
| GET | `/api/v1/commerce/checkout/shipping-methods` | `commerce.enabled` |
| GET | `/api/v1/commerce/checkout/payment-methods` | `commerce.enabled` |
| POST | `/api/v1/commerce/checkout` | `commerce.enabled` (send `Idempotency-Key`) |
| GET | `/api/v1/commerce/orders` | `commerce.enabled` |
| GET | `/api/v1/commerce/orders/:id` | `commerce.enabled` |
| POST | `/api/v1/commerce/orders/:id/returns` | `commerce.enabled` |
| POST | `/api/v1/commerce/products/:id/save` | `tools.manage` |

Seller (Business Space + capability before any Admin call):

| Method | Path | Capability |
| --- | --- | --- |
| GET | `/api/v1/commerce/store` | `commerce.products.manage` |
| GET/POST/PATCH/DELETE | `/api/v1/commerce/seller/products` | `commerce.products.manage` |
| PATCH | `/api/v1/commerce/seller/products/:id/variants/:variantId` | `commerce.inventory.manage` |
| GET | `/api/v1/commerce/inventory` | `commerce.inventory.manage` |
| GET | `/api/v1/commerce/seller/orders` | `commerce.orders.manage` |
| POST | `/api/v1/commerce/seller/orders/:id/fulfill` | `commerce.orders.manage` |
| GET | `/api/v1/commerce/customers` | `commerce.orders.manage` |
| GET/POST | `/api/v1/commerce/promotions` | `commerce.promotions.manage` |
| GET | `/api/v1/commerce/channels` | `commerce.channels.manage` |
| GET | `/api/v1/commerce/dashboard` | `commerce.analytics` |

Public ingest and assets:

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/api/v1/commerce/events` | HMAC `x-adhoi-signature`; Vendure plugin |
| GET | `/api/v1/commerce/assets/*` | Proxied product images |

`422 UNPROCESSABLE` is used for commerce domain failures (empty cart, insufficient stock, illegal order transition). Idempotency-key reuse with a different body is `409 CONFLICT`.

