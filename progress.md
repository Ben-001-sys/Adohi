# Adohi Keycloak SSO progress

Date: 2026-08-29

## Done

- Inspected the live topology: Keycloak at `https://keycloak.emma.benuel.dedyn.io`, realm `sso-test`, Traefik on `sso-test-data` (not `sso-proxy`), Vendure 3.7.2, storefront on port 3001, dashboard on port 5173 / `vendureback.emma.benuel.dedyn.io`.
- Installed `@datasolution/vendure-plugin-keycloak` and `jose` in `vendure/apps/server`. Vendure version is compatible; no core upgrade.
- Registered the plugin from environment variables only. Native Vendure login remains. Administrators are not auto-created. Shop customers auto-register (`autoRegisterShopCustomers: true`).
- Added storefront identity/session boundary under `platform/identity` and `features/authentication` (state machine, returnTo hardening, CSRF state, silent SSO, callback, logout vs logout-everywhere).
- Storefront callback is `/auth/callback`. Admin callback is the existing dashboard host: `https://vendureback.emma.benuel.dedyn.io/dashboard/keycloak-callback`.
- Traefik file provider now routes `https://adohi.benuel.dedyn.io` to the same Next.js storefront as `vendurefront.emma.benuel.dedyn.io`.
- DNS already points `adohi.benuel.dedyn.io` at this server. TLS handshake on that host works.
- Unit tests for the auth state machine, returnTo, state comparison, and error mapping pass.
- Live local checks: Vendure server starts on 3000, Next.js starts on 3001, invalid callback is rejected (`invalid_state`, no `code` left in the URL), sign-in starts one silent SSO attempt.

## Not done / blocked

- Keycloak client secrets are not in the Vendure server env yet. The plugin therefore does not register, so `keycloakAuthConfig` is absent from the Shop API.
- Creating `adohi-vendure-admin` / `adohi-vendure-shop` via the Keycloak admin API was not executed from this session (remote shared-state change). Script is ready: `vendure/apps/server/scripts/provision-keycloak-clients.mjs`.
- Because of that, Admin SSO, Shop SSO, existing-session auto-login against a real Keycloak user, and Playwright browser journeys are not verified end-to-end.
- Chromium on this host previously failed without `libatk-1.0.so.0`. `playwright install-deps` is still required for browser QA.
- Browser PKCE is implemented as helpers only. The plugin’s confidential-client exchange does not accept `code_verifier`, so the authorize request does not send a challenge.

## Commands

```bash
cd vendure
pnpm --filter server exec node scripts/provision-keycloak-clients.mjs   # writes secrets to apps/server/.env
pnpm --filter storefront test
pnpm --filter storefront test:e2e
pnpm dev
```

## Values still required

| Value | Status |
| --- | --- |
| KEYCLOAK_SERVER_URL | configured |
| KEYCLOAK_REALM | configured (`sso-test`) |
| Admin / shop client IDs | chosen (`adohi-vendure-admin`, `adohi-vendure-shop`) |
| Admin / shop client secrets | **required** — Keycloak → Clients → Credentials |
| Admin redirect URI | configured (`vendureback.../dashboard/keycloak-callback`) |
| Shop redirect URI | configured (`https://adohi.benuel.dedyn.io/auth/callback`) |
| Traefik routing | added; public host returns 504 until storefront is up |
| TLS | Keycloak verified; Adohi certificate answers on 443 |
| Shop / Admin SSO | blocked on secrets |
| Playwright E2E | written; not green without browser deps + secrets |
