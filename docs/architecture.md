# Architecture

Adohi is a multi-context platform. Commerce is one capability behind NestJS, not a storefront the browser talks to.

```text
Next.js Adohi UI  →  same-origin /api/v1 BFF  →  NestJS Platform Core  →  Vendure GraphQL
                                                  └── Payload (unchanged)
```

## Ownership

| System | Owns |
| --- | --- |
| **Vendure** | Products, variants, prices, inventory, cart, checkout, commerce orders, payments, fulfillment, promotions, channels, commerce customers |
| **NestJS Core** | Principal, Space, capabilities/entitlements, `ExternalReference`, `CommerceStore`, Shop API sessions, Adohi events/outbox, return/refund *policy* (not refund mechanics) |
| **Next.js Adohi** | UX. Adohi DTOs only (`AdohiProduct`, `AdohiCart`, `AdohiOrder`). No Vendure types in React |
| **Payload** | CMS documents. Not a catalog |

Next.js must not call Vendure, Payload, Keycloak, Postgres, NATS, or a PSP. The BFF proxies `/api/v1` to Core only.

## Space ≠ Channel ≠ Store

An Adohi **Space** is a membership context. A Business Space may have one Adohi **CommerceStore** bound to Vendure’s existing default channel via `ExternalReference` (`provider=vendure`, `externalType=channel`). Core does not auto-create a Vendure channel per seller.

The same Keycloak identity is a buyer in a Personal Space and a seller in a Business Space. The Adohi UI never sends people to the Vendure storefront or Admin.

## Adohi IDs

Canonical product and order ids in Adohi APIs are `external_references.id` (UUIDv7). Vendure ids stay in `external_references.external_id`. Catalog listing uses `ensure` so a public bind does not steal a seller Space’s ownership.

## Events

A Vendure plugin HMAC-posts domain events to Core. Core writes an outbox row. When `NATS_URL` is set, an outbox publisher emits JetStream messages. Checkout does not wait on NATS.

Ledger, attribution, commission, payout, and a notification inbox are not in this phase. Outbox event names are the hook those systems would consume later.
