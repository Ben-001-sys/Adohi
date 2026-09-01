
### Callback loop

Keycloak originally redirected to `/app`, while the Dashboard callback logic
was on `/app/login`. The browser therefore loaded the login page again without
submitting the authorization code. The configured callback was changed to
`/app/login?auth_provider=vymalo-keycloak`, and the route was verified in live
server logs.

### Vymalo callback compatibility

Vymalo `1.0.10` required a `scope` query parameter even though Keycloak's
standard callback may omit it. It also decoded the JWT with `complete: true` but
read claims from the wrong level. A persistent pnpm patch now:

- accepts callbacks containing `code` and `state` without requiring `scope`;
- uses the configured scope for the token exchange; and
- reads identity claims from `decoded.payload`.

The patch is stored under `patches/` and recorded in the workspace lockfile so
it survives dependency reinstalls.