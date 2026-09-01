# NestJS Core Foundation

Implementation contract for the Adohi Platform Core spine.

This document is the phase contract. It describes what already exists, what this phase adds, and what it explicitly does not add.

## Existing backend state

There is no first-party NestJS application in this repository. NestJS appears only as a transitive dependency of Vendure.

Current backends remain separate and are not extended by this phase:

| System | Location | Role |
| --- | --- | --- |
| Vendure | `vendure/apps/server` | Commerce |
| Payload | `payload/` | CMS |
| Medusa | `medusa/apps/backend` | Leftover commerce scaffold |
| Adohi frontend | `frontend/adohi` | Next.js UI on mock adapters |

Shared infrastructure already running:

- PostgreSQL 17 on `sso-test-data`
- Redis
- Keycloak 26, realm `sso-test`
- Traefik for Vendure, Payload, and the Adohi frontend

Architecture authority: `docs/platform_architecture_vendure.md` §9–10. Product rules: `docs/Project-context.txt`. Keycloak `sub` is not the Adohi principal ID (`docs/adohi-keycloak-sso.md`).

## What this phase adds

A standalone NestJS modular monolith at `platform-core/`.

It owns Adohi platform primitives:

- Principal and IdentityReference
- Account, Brand, Space, ActiveContext
- Membership, Invitation, RoleBinding
- Capability and AuthorizationContext
- Entitlement foundation
- Configuration foundation
- AuditEvent
- ExternalReference
- Health, readiness, and version

## What this phase does not add

- Vendure, Payload, Medusa, or any commerce/CMS integration
- Product catalog, cart, checkout, orders
- Payments, plans, subscriptions, usage metering
- Marketplace, affiliates, advertising
- NATS, Temporal, OpenTelemetry, Cerbos install
- Keycloak administration, password login, MFA, registration UI
- Frontend work
- Email or SMS delivery
- Search, analytics, realtime, notifications

## Module map

```text
platform-core/src/
  identity/          Principal, IdentityReference, IdentityProvider
  accounts/          Account
  brands/            Brand
  spaces/            Space, ActiveContext resolution
  memberships/       Membership, Invitation, RoleBinding
  authorization/     Capability registry, AuthorizationContext, PDP
  entitlements/      Entitlement
  configuration/     typed Configuration registry
  audit/             append-only AuditEvent
  external-references/
  common/            IDs, errors, logging, validation, transactions
  health/            /health /ready /version
```

Dependency direction:

```text
HTTP controller
  → application service
  → domain
  → repository port
  → TypeORM infrastructure
```

Modules never import another module's ORM entities.

## Authentication boundary

```text
Bearer token
  → IdentityProvider
  → { provider, subject }
  → IdentityReference
  → Principal
```

Keycloak remains the external identity provider. NestJS consumes authenticated identity. It does not become an identity provider.

## Authorization boundary

```text
Request
  → Principal
  → ActiveContext
  → Membership
  → RoleBinding
  → Capability + Entitlement
  → PolicyDecisionPoint
```

NestJS resolves authorization context. An in-process capability policy is the current PDP. Cerbos can replace that adapter later.

## Database ownership

NestJS owns database `adohi_platform` on the existing PostgreSQL 17 instance.

It does not own Vendure, Payload, Keycloak, or application-data tables.

See `docs/DATABASE-OWNERSHIP.md`.

## Migration strategy

TypeORM migrations. `synchronize` is disabled outside tests. Schema changes ship as versioned migrations.

## Testing strategy

Jest + Supertest against `adohi_platform_test`.

- Unit tests for domain rules and state machines
- Integration tests for persistence, transactions, and audit
- API tests for authentication, isolation, and forged context

The Alice / Bob / Sarah scenario is a required demonstration.

## Future integration boundaries

Documented only, not implemented:

```text
NestJS Core
  ├── Identity abstraction → Keycloak
  ├── Authorization boundary → Cerbos
  ├── Commerce boundary → Vendure
  ├── Content boundary → Payload
  ├── App Data Plane → PostgreSQL
  ├── Event transport → NATS
  ├── Durable workflows → Temporal
  └── External services → adapters
```
