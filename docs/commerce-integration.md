# Commerce integration

Vendure 3.7.2 is the commerce engine. NestJS Platform Core is the facade. Adohi Next.js consumes only `/api/v1/commerce`.

## Runtime

| Process | Port | Role |
| --- | --- | --- |
| Payload | 3000 | CMS (already occupies this host port) |
| Vendure storefront | 3001 | Operator tool only; not the product UI |
| Adohi Next.js | 3010 | Buyer and seller UX |
| NestJS Core | 3020 | Authz, translation, sessions, outbox |
| Vendure server + worker | **3040** | Shop `/shop-api`, Admin `/admin-api` |
| NATS JetStream (optional) | 4222 / 8222 | Outbox fan-out |

Vendure listens on `VENDURE_SERVER_PORT=3040` so it does not collide with Payload.

Optional Traefik host `vendureapi.emma.benuel.dedyn.io` is for operators/GraphiQL. The Adohi browser never uses it. Product images are proxied by Core (`GET /api/v1/commerce/assets/...`).

## Environment (Core)

Do not put Shop/Admin credentials or GraphQL URLs in `NEXT_PUBLIC_*`.

```
VENDURE_SHOP_API_URL=http://127.0.0.1:3040/shop-api
VENDURE_ADMIN_API_URL=http://127.0.0.1:3040/admin-api
VENDURE_CHANNEL_TOKEN=__default_channel__
VENDURE_SUPERADMIN_USERNAME=superadmin
VENDURE_SUPERADMIN_PASSWORD=...
VENDURE_ASSET_URL=http://127.0.0.1:3040
VENDURE_WEBHOOK_SECRET=...
NATS_URL=   # optional; checkout still succeeds when empty or NATS is down
```

Vendure:

```
VENDURE_SERVER_PORT=3040
ADOHI_CORE_EVENTS_URL=http://127.0.0.1:3020/api/v1/commerce/events
ADOHI_EVENTS_SECRET=<same as VENDURE_WEBHOOK_SECRET>
```

Tests use `InMemoryCommerceProvider` unless `VENDURE_LIVE_TEST=true`.

## Adapter

`CommerceModule` injects `COMMERCE_PROVIDER`:

- `VendureAdapter` — GraphQL Shop + Admin clients (server-only token cache)
- `InMemoryCommerceProvider` — sample catalog (Laptop, Instant Camera, Camera Lens)
- `UnconfiguredCommerceProvider` — honest empty when env is missing

NestJS never queries Vendure Postgres.

## Sample catalog

The seeded Vendure shop has 54 products (Laptop, Instant Camera, Camera Lens, …), 9 collections, one channel `__default_channel__`, one seller `Default Seller`. Those products are shop-visible through `GET /api/v1/commerce/products`. They are **not** listed as a Business Space catalog unless that Space created/bound them.

## Sessions

`commerce_sessions` stores the per Principal+Space Shop API bearer and active order code. Tokens never go to the browser.

## Checkout

Dummy payment handler (`automaticSettle: false`). Core reports success only when Vendure `addPaymentToOrder` reaches `PaymentAuthorized` or `PaymentSettled`. Send `Idempotency-Key` on checkout, payment, refund, and fulfill.

## Events

`vendure/apps/server/src/plugins/adhoi-bridge` subscribes to product, order, payment, fulfillment, refund, and promotion events and HMAC-POSTs `{ type, payload }` with `x-adhoi-signature`. Core verifies, writes `outbox_events`, and optionally publishes `adohi.commerce.<type>` on NATS.

On a paid order Core also creates `OwnedItem` + ObjectLink `owned` (Remember) and an `AuditEvent`.

Outbox names later systems would consume: `order.placed`, `order.state_changed`, `payment.changed`, `fulfillment.changed`, `refund.changed`, `product.changed`, `promotion.changed`.
