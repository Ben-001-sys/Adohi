# Adohi Keycloak SSO

Keycloak authenticates. Adohi maps the resulting identity into application context.
Vendure owns the commerce session. This document does not replace those boundaries.

## Hosts

| Role | URL |
| --- | --- |
| Storefront | https://adohi.benuel.dedyn.io |
| Vendure dashboard | https://vendureback.emma.benuel.dedyn.io |
| Vendure Shop/Admin API | https://vendureback.emma.benuel.dedyn.io is the Vite dashboard; the API is the Vendure server on port 3000 |
| Keycloak | https://keycloak.emma.benuel.dedyn.io |

Traefik uses the existing `sso-test-data` network (`exposedByDefault: false`).
`sso-proxy` also exists on this host; Adohi routing was added to the live Traefik file provider, not by inventing a second ingress.

## ENVIRONMENT VALUE MAP

`KEYCLOAK_SERVER_URL`  
Value: `https://keycloak.emma.benuel.dedyn.io`  
Get it from: the known Keycloak hostname.

`KEYCLOAK_REALM`  
Value: `sso-test`  
Get it from: Keycloak Admin Console → realm selector.

`KEYCLOAK_ADMIN_CLIENT_ID`  
Value: `adohi-vendure-admin`  
Get it from: Keycloak → Clients → client ID.

`KEYCLOAK_ADMIN_CLIENT_SECRET`  
Value: `<SECRET>`  
Get it from: Keycloak → Clients → `adohi-vendure-admin` → Credentials → Client secret.

`KEYCLOAK_ADMIN_REDIRECT_URI`  
Value: `https://vendureback.emma.benuel.dedyn.io/dashboard/keycloak-callback`  
Get it from: the live Vendure dashboard hostname (`vendureback.emma.benuel.dedyn.io`, port 5173).

`KEYCLOAK_SHOP_CLIENT_ID`  
Value: `adohi-vendure-shop`  
Get it from: Keycloak → Clients → client ID.

`KEYCLOAK_SHOP_CLIENT_SECRET`  
Value: `<SECRET>`  
Get it from: Keycloak → Clients → `adohi-vendure-shop` → Credentials → Client secret.

`KEYCLOAK_SHOP_REDIRECT_URI`  
Value: `https://adohi.benuel.dedyn.io/auth/callback`  
Get it from: the storefront callback route. Local development also allows `http://localhost:3001/auth/callback`.

## Shop flow

```
Browser
→ Adohi session check
→ silent OIDC (prompt=none) once, if no app session
→ Keycloak
→ /auth/callback (state validated)
→ Vendure authenticate { keycloak_shop }
→ Adohi/Vendure session cookie
→ original safe returnTo
```

Automatic SSO uses `prompt=none`. It does not read Keycloak cookies.
A failed silent attempt sets `adohi-sso-attempted` and shows the normal login UI.

## Commands

```bash
cd vendure
pnpm --filter server exec node scripts/provision-keycloak-clients.mjs
pnpm --filter storefront test
pnpm --filter storefront test:e2e
pnpm dev
```

## KEYCLOAK SETUP

```
[ ] Realm created/selected (sso-test)
[ ] Realm name copied
[ ] Admin client created (adohi-vendure-admin)
[ ] Admin client authentication enabled
[ ] Admin standard flow enabled
[ ] Admin redirect URI added
[ ] Admin client secret copied to server env
[ ] Shop client created (adohi-vendure-shop)
[ ] Shop client authentication enabled
[ ] Shop standard flow enabled
[ ] Shop redirect URI added
[ ] Shop client secret copied to server env
[ ] email scope/claim verified
[ ] given_name verified
[ ] family_name verified
[ ] test user created
```

## Notes

- `autoRegisterShopCustomers` is `true`.
- Administrators are never auto-created.
- The Keycloak `sub` is stored in Vendure `ExternalAuthenticationMethod`. It is not the Adohi principal ID.
- Browser PKCE is prepared in `platform/identity/pkce.ts` but not sent, because the plugin's confidential-client token exchange does not accept a `code_verifier`.
- Secrets must never use `NEXT_PUBLIC_*`.
