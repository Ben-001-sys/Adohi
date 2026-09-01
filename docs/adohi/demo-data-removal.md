# Demo data removal

Audit of fixture / mock / sample data after the frontend integration phase.

## Removed from production (live mode)

These no longer power a signed-in session when `NEXT_PUBLIC_ADOHI_DATA_MODE` is not `fixtures`:

| Surface | Previous source | Live behavior |
| --- | --- | --- |
| Home Today / Continue / Saved | `fixtures/ama.ts`, hard-coded event and products | `GET /today`, collections, saved items |
| Saved | localStorage product ids + `PRODUCTS` | `GET /capture` |
| Collections | `COLLECTIONS` fixture | `GET /collections` |
| Plans | `PLANS` fixture | `GET /plans` |
| Content | `INITIAL_CONTENT` | `GET /content` |
| Account / Spaces | Ama Mensah catalog | `GET /me/context` |
| Share link | hard-coded `go.adohi.com/…` | `POST /shares` → `/shared/:token` |
| Notifications / Activity | inline demo rows | empty state |
| Discover products / events | `PRODUCTS`, `EVENT`, `REQUEST` | Vendure sample catalog via `/commerce/products`; events/requests stay empty until those APIs exist |
| Audience / Analytics / Customers | fixture tables and metrics | customers from seller API (redacted); analytics honest counts or empty |
| Checkout success | `mockCommerce` | dummy payment through Core; no fake success |
| Promotion launch | `mockPromotion` | `/promote` still advertising; Vendure coupons on `/promotions` |
| Demo banner | always visible | hidden in live mode |

Empty accounts see empty states, not fabricated records.

## Replaced with real API

Capture, saved items, collections, lists, plans, tasks, reminders, Today, decisions, notes, owned items, shares, content draft/publish, Space switch, create Space, session, commerce catalog/cart/checkout/orders/seller catalog.

## Retained for tests

| Location | Why |
| --- | --- |
| `frontend/adohi/src/fixtures/ama.ts` | Deterministic visual and navigation fixtures |
| `frontend/adohi/src/adapters/mock/*` | Fixture-mode search, sync, and commerce adapters |
| `frontend/adohi/e2e/helpers/state.ts` | Playwright localStorage seed |
| `platform-core/test/**` | Alice / Bob / Sarah synthetic users |

Playwright visual specs set `NEXT_PUBLIC_ADOHI_DATA_MODE=fixtures`.

## Retained for development

Mock adapters remain importable for fixture mode and future Storybook. They are not the default authenticated data source.

## Backend gaps (not faked)

| Capability | Gap |
| --- | --- |
| Content body / blocks / media | Adohi content API returns title and state, not Payload block trees |
| Local content create/publish | Returns `INVALID_STATE` until `PAYLOAD_API_URL` + `PAYLOAD_SERVICE_TOKEN` are set on Core |
| Public content list | No unauthenticated `GET /content` for SEO pages |
| Guest share body | Public share returns type/id/expiry, not collection members |
| Share pause / revoke | No API |
| Collection rename / reorder / visibility | Create/list/members only |
| Decision vote / poll / outcome | Candidates and criteria only |
| Notifications / activity feed | No API |
| Universal search | No API |
| Invitations by email | Invitee must already be a Principal |
| Commerce | Connected through NestJS → Vendure. Dummy payment only. No ledger/payout |
| Today undated tasks | Core previously only returned tasks with `dueAt` in the next 48 hours; undated open tasks are now included |
