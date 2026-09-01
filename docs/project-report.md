# SSO Integration Project Report

**Date:** 2026-08-25
**Audience:** Project Manager
**Scope:** Current checked-out repository and deployed integration testbed

## Executive Summary

This project is an integration testbed for two ecommerce applications using
Keycloak as a shared OpenID Connect identity provider:

- **Medusa:** commerce backend, Admin dashboard, and Next.js storefront.
- **Payload:** separate Next.js/Payload ecommerce application with its own
  Admin panel and customer account area.

The core SSO implementation is in place for Medusa Admin, the Medusa
storefront, and Payload admin/customer authentication. The applications do
not share application sessions. Keycloak authenticates the identity, after
which each application creates its own local session or token.

The current state is suitable for integration testing and a PM demonstration.
It is not yet a production release: the worktree contains substantial
uncommitted implementation changes, automated SSO coverage is limited, and
security/configuration hardening remains.

## Delivered Work

### 1. Infrastructure and Public Routing

- Docker Compose provisions PostgreSQL 17, Redis 8, and Keycloak 26.7.1.
- Traefik 3.7 is now the public HTTPS entry point and replaces the previous
  Caddy configuration.
- Traefik terminates TLS with Let's Encrypt and redirects HTTP to HTTPS.
- PostgreSQL and Redis remain bound to localhost and are not publicly exposed.
- The shared Docker network is `sso-test-data`.
- Native application processes are routed through Traefik to host ports:
- PostgreSQL was configured with `max_connections=200` after the initial
  migration encountered connection exhaustion.


### 4. Payload Admin and Customer SSO

- Added `GET /api/auth/keycloak` to start an SSO attempt.
- Added `GET /api/auth/keycloak/callback` to complete the flow.
- The start endpoint records both OAuth state and the requested flow type in
  secure, HTTP-only cookies.
- The callback validates the state cookie before exchanging the authorization
  code with Keycloak.
- The Keycloak ID token is verified against the remote Keycloak JWKS with
  issuer and audience validation.
- Customer flow:
  - Finds an existing Payload user by normalized email.
  - Creates a new customer user when no matching user exists.
  - Preserves the existing user's role rather than changing it during login.
- Admin flow:
  - Requires the Payload user to already exist.
  - Requires the existing user to have the `admin` role.
  - Rejects ordinary Keycloak users instead of granting arbitrary admin access.
- Successful authentication creates a Payload-native JWT cookie and redirects
  to `/account` or `/admin` according to the flow.
- The Users collection uses customer/admin roles, secure cookies, a 14-day JWT
  lifetime, and access controls for administrative operations.
- Existing Payload ecommerce capabilities remain available, including products,
  pages, media, carts, checkout, orders, and Stripe-related integration.

## End-to-End Authentication Model

1. The user selects Keycloak login in Medusa or Payload.
2. The application generates OAuth state and redirects to Keycloak.
3. Keycloak authenticates the user and returns an authorization code.
4. The application validates state and exchanges the code for tokens.
5. The application validates and maps the Keycloak identity to a local user.
6. The application issues its own local JWT/session and uses it for subsequent
   requests.

Logging in to one application does not create a local session in the other.
However, while the Keycloak SSO session is active, the second application can
usually authenticate without asking for credentials again.

## Important Compatibility Fix

The pinned Vymalo package version `1.0.10` was incompatible with the actual
Keycloak callback response in two ways:

- It required a `scope` query parameter even when Keycloak returned only
  `code` and `state`.
- It decoded the access token with `complete: true` but read claims from the
  wrong object level.

A persistent pnpm patch at
`medusa/patches/@vymalo__medusa-keycloak@1.0.10.patch` now accepts the standard
callback, uses the configured scope for token exchange, and reads claims from
`decoded.payload`. The patch hash is recorded in `medusa/pnpm-lock.yaml` so it
survives dependency installation.

## Verification Completed

The following checks have succeeded for the current Medusa deployment:

- TypeScript check with `pnpm exec tsc --noEmit`.
- Database readiness and migration with `pnpm predeploy`.
- Medusa production build with `pnpm build`.
- Medusa health endpoint returning HTTP 200.
- Admin endpoint returning HTTP 200 with compiled assets.
- Provider listing containing `vymalo-keycloak`.
- OAuth initiation returning HTTP 200 and a Keycloak authorization location.
- OAuth callback requests reaching Medusa's callback endpoint.
- Runtime issues involving PostgreSQL pool exhaustion, Redis configuration,
  Vite host validation, development asset exposure, and the callback loop were
  diagnosed and addressed.

Payload and storefront source implementations are present, but a complete
browser-based login smoke test for every success and failure path still needs
to be recorded as a formal acceptance result.

## How To Run

### Infrastructure

```bash
cd infrastructure

```

The external Docker network `sso-test-data` must exist. Required values are
provided through the infrastructure environment configuration.

### Medusa

```bash
cd medusa
pnpm install
pnpm dev
```

For production Admin verification:

```bash
cd apps/backend
pnpm build
pnpm predeploy
pnpm start
```

### Payload

```bash
cd payload
pnpm install
pnpm dev
```

Production credentials, redirect URIs, database/Redis URLs, CORS values, JWT
secrets, cookie secrets, and application secrets must be supplied through
environment configuration.

## Open Risks and Follow-up Work

1. Replace the Medusa provider's `Math.random()` state generation with
   `crypto.randomUUID()` or `crypto.randomBytes()`.
2. Enforce strict redirect URI allowlists. The callback URL should not be
   accepted solely because it was supplied by a browser request.
3. Evaluate and add PKCE for browser-based flows where supported by the
   provider architecture.
4. Add project-owned automated tests for successful login, first-time user
   creation, returning users, invalid state, expired state, token exchange
   failures, and unauthorized Payload admin access.
5. Remove or clearly archive the inactive
   `payload/src/endpoints/auth/keycloak.ts.admin-working` duplicate.
6. Make required Keycloak configuration and client secrets fail fast instead
   of falling back to deployment URLs or an empty secret.
7. Review token handling, logs, metadata storage, access control, and secret
   rotation before production use.
8. Review the complete uncommitted diff, including deleted legacy login files,
   generated artifacts, and infrastructure changes, before committing.
9. Record the final acceptance test matrix in `docs/testing.md` and the
   architectural choices in `docs/decisions.md`.

## Overall Assessment

The project has moved from an initial SSO proof of concept to a functioning
multi-application integration with public HTTPS routing, Medusa Admin and
storefront flows, Payload admin/customer flows, and documented compatibility
fixes. The remaining work is primarily release hardening and acceptance
evidence: secure state/redirect handling, automated coverage, environment
validation, cleanup of duplicate files, and a deliberate review of the
uncommitted implementation before production approval.
