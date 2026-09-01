# Keycloak Integration (Platform Core)

Keycloak proves who the browser user is. Platform Core owns Principal, IdentityReference, session, and ActiveContext.

This document contains no secrets.

## Boundary

| System | Owns |
| --- | --- |
| Keycloak | Users, credentials, MFA, IdP sessions, the `adohi-core` client |
| Platform Core | Principal, IdentityReference, Adohi session cookie, ActiveContext, authorization |

Email is never the identity key. The only identity key is `(provider, subject)` where `provider` is `keycloak` and `subject` is the Keycloak `sub` claim.

Keycloak roles are not mapped to Adohi roles.

Bearer API tokens and the existing `oidc` / `dev` providers keep working. Browser login for Core uses `keycloak`.

## Realm and discovery

| Item | Value |
| --- | --- |
| Realm | `sso-test` |
| Issuer | `https://keycloak.emma.benuel.dedyn.io/realms/sso-test` |
| Discovery | `https://keycloak.emma.benuel.dedyn.io/realms/sso-test/.well-known/openid-configuration` |
| JWKS | issuer + `/protocol/openid-connect/certs` |
| Client ID | `adohi-core` (confidential, dedicated; not the Vendure or Payload clients) |
| Scopes | `openid profile email` |

Always use the **public** issuer URL. Do not use `http://keycloak:8080` as the issuer.

## Claims

| Claim | Use |
| --- | --- |
| `sub` | Identity key (`IdentityReference.subject`) |
| `email` | Optional Principal metadata only |
| `name` | Optional Principal metadata only |
| `iss`, `aud`, `exp`, `nbf` | Validated on tokens |
| `nonce` | Validated on the authorization-code ID token |

## Browser login

1. `GET /auth/keycloak` stores PKCE verifier, `state`, and `nonce` server-side and redirects to Keycloak.
2. Keycloak redirects to the callback with `code` and `state`.
3. `GET /auth/keycloak/callback` validates `state`/`nonce`, exchanges the code, validates the ID token, resolves Principal (JIT Personal Account/Space on first login), and sets the Adohi session cookie.
4. Concurrent first logins for the same `(keycloak, sub)` create one Principal. A unique-constraint violation reloads the existing mapping.
5. Optional `returnTo` on `GET /auth/keycloak` must match `FRONTEND_PUBLIC_URL`. After success, Core issues a one-time handoff and redirects the browser to that frontend URL. Next.js exchanges `POST /auth/session/handoff` for the session. This is the same Keycloak → Principal flow, not a second identity system.

Redirect URIs on the Keycloak client:

- Production: `https://core.adohi.benuel.dedyn.io/auth/keycloak/callback`
- Local: `http://127.0.0.1:3020/auth/keycloak/callback`

## Session vs Keycloak SSO

The browser holds only `adohi_core_session` (signed session id). It does not hold Keycloak tokens in JavaScript.

| Cookie | `adohi_core_session` |
| --- | --- |
| Flags | `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` when `CORE_PUBLIC_URL` is https |
| Domain | unset (not shared with Vendure, Payload, or Next) |
| Store | `application_sessions` (`id`, `principalId`, `expiresAt`, `createdAt`) |

Logout clears the Adohi session. When configured, Core also redirects to Keycloak end-session so the IdP SSO session can end.

Pending OIDC parameters live in `oidc_login_states`, not in unsigned query strings.

## Auth to APIs

`AuthGuard` accepts either:

- `Authorization: Bearer <jwt|dev-token>` (resource-server / tests)
- `adohi_core_session` cookie (browser)

Controllers use `req.principal`. They do not read `req.user.sub`.

Disabled Principals are treated as unauthenticated.

## Public Core host and Traefik

`https://core.adohi.benuel.dedyn.io` is routed by the existing Traefik file provider to the native NestJS process on `host.docker.internal:3020`. Core is not Dockerized.

**DNS (not managed in this repo):** create an A or AAAA record for `core.adohi.benuel.dedyn.io` pointing at the same server as `adohi.benuel.dedyn.io`. HTTP→HTTPS is already global. Health stays public: `GET /health`, `GET /ready`.

Traefik reaches Core the same way as Payload/Vendure: `http://host.docker.internal:3020`. On this host, UFW must allow the `sso-test-data` network (`172.18.0.0/16`) to `172.17.0.1:3020`, matching the existing rules for ports 3000–3002.

Verify through Traefik: `https://core.adohi.benuel.dedyn.io/health`.

## Environment

Placeholders only. Secrets stay in `platform-core/.env` and are never committed.

```text
AUTH_MODE=oidc
CORE_PUBLIC_URL=https://core.adohi.benuel.dedyn.io
FRONTEND_PUBLIC_URL=http://127.0.0.1:3010
KEYCLOAK_ISSUER=https://keycloak.emma.benuel.dedyn.io/realms/sso-test
KEYCLOAK_REALM=sso-test
KEYCLOAK_CLIENT_ID=adohi-core
KEYCLOAK_CLIENT_SECRET=
KEYCLOAK_REDIRECT_URI=https://core.adohi.benuel.dedyn.io/auth/keycloak/callback
SESSION_SECRET=
```

Local development: `CORE_PUBLIC_URL=http://127.0.0.1:3020` and the matching local redirect URI. Tests keep `AUTH_MODE=dev`.

Provision the client (writes `KEYCLOAK_CLIENT_SECRET` into `platform-core/.env` only):

```bash
node platform-core/scripts/provision-keycloak-core-client.mjs
```
