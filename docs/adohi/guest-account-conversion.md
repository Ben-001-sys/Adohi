# Guest → Account conversion

Adohi asks for an account only when identity is required. The original object and intended action survive sign-in and registration. Account creation is a bridge, not a destination.

## Guest states

| State | Meaning |
| --- | --- |
| Anonymous | No Core Principal. Public/unlisted objects can still be viewed. |
| Guest with share context | Browser is on `/shared/:token`. The token is a capability for that object, not a user identity. |
| Guest with invitation context | Browser is on `/invitations/:id`. Role and Space come from the server invitation. |
| Authenticated user | Core Principal + `adohi_session`. Personal Space already exists or is provisioned on first login. |
| Authenticated user + Space context | `/me/context` selected Space. Guest headers never forge this. |

A guest is not an anonymously authenticated Principal. Opening a public URL does not create a Core identity.

## Conversion flow

```text
Guest object
  → intended action (Save / Follow / Join / Accept / Buy)
  → /auth/login?next=<same-origin path + allowlisted intent>
  → Core GET /auth/keycloak (OIDC state, nonce, PKCE)
  → Keycloak sign-in or registration
  → Core callback provisions Principal + session
  → one-time session_handoffs row stores return_path + intent
  → Next /auth/callback exchanges handoff
  → redirect to stored path (query `next` is ignored)
  → page resumes the action
  → Core revalidates policy and executes
```

Home is only used when no valid continuation exists.

## Continuation mechanism

Continuation is stored on the existing one-time `session_handoffs` row (`return_path`, `intent`), not in a guest JWT, localStorage, or a new identity table.

- Created from sanitized `returnTo` on the Keycloak login state.
- Returned by `POST /auth/session/handoff` as `{ continue: { path, intent } }`.
- Single-use. TTL is the existing handoff TTL (two minutes).
- Next.js `/auth/callback` uses the server path. A client-swapped `?next=` cannot change destination after Keycloak.
- Same-browser only. Cross-device continuation is not implemented.

Allowlisted intents: `view`, `save`, `follow`, `join`, `accept_invitation`, `collaborate`, `buy`.

Unknown query parameters (including forged Space/object IDs and roles) are stripped. Object identity lives in the path (`/shared/:token`, `/products/:id`, `/invitations/:id`, `/space/:slug`).

## Supported actions

| Action | Status | Resume |
| --- | --- | --- |
| VIEW | implemented | Return to the object. |
| SAVE (shared object) | implemented | Re-fetch share, capture into Personal Space. |
| SAVE (product) | implemented | `POST /commerce/products/:id/save` into Personal Space. |
| FOLLOW | implemented | `POST /spaces/:id/follow`. Does not create membership. |
| JOIN | implemented | Existing join policy, including approval_required. |
| ACCEPT_INVITATION | implemented | Server invitation is authoritative for Space and role. |
| BUY | partial | Returns to the product. Cart/checkout still uses existing Vendure-backed APIs. Guest cart is not supported. Auto-add-to-cart is not performed. |
| COLLABORATE | future | Intent is preserved. Access is not granted automatically; the owner must add a collaborator. |

RSVP, forms, polls, booking, and guest collaboration are not implemented. The same continuation primitive can carry a future intent without a second auth system.

## Security

- **OIDC**: existing state, nonce, and PKCE are unchanged.
- **Tamper protection**: destination and intent are bound to the handoff row, not the browser `next` query after callback.
- **Safe redirects**: `FRONTEND_PUBLIC_URL` allowlist. External URLs are rejected.
- **Expiration**: login state, handoff, share, and invitation TTLs are re-checked.
- **Replay**: a consumed handoff returns 401. Intent query is stripped after resume so back/refresh does not repeat the action.
- **Share revalidation**: Save re-fetches `GET /shares/:token`. Expired/revoked shares 404 and the action fails; the account remains.
- **Invitation revalidation**: Accept uses Core invitation rules (expired, cancelled, already member, wrong actor).
- **Space isolation**: Save uses the actor's Personal Space id from `/me/context`, not a client-supplied viewed Space.
- **Role protection**: invitation `intendedRole` is server-side. Client `intent=ADMIN` is dropped.
- **Session fixation**: a new application session is created for the authenticated Principal. Guest cookies do not become that session.

## Failure states

| Case | UX |
| --- | --- |
| Share expired/revoked/deleted | Guest or returning user sees the object is unavailable. Account remains. |
| Invitation expired | "Invitation expired". No membership. |
| Invitation revoked | "Invitation revoked". |
| Already a member | "You already have access" → Open Space. No duplicate membership. |
| Login cancelled | Redirect back to the original object without completing the action. |
| Login failed | Return to `/login` with the original `next` still attached. |
| Action fails after signup | Explain the failure. Account remains valid. |

## Acquisition / attribution

Opaque share tokens remain the public link. This task does not add `?ref=` or affiliate query parameters. Source type is implicit in the path (`SHARE`, `INVITATION`, public product/Space). Full analytics and affiliate infrastructure are out of scope.

Audit events already recorded: `auth.start`, `auth.success`, `auth.fail`, plus `auth.cancelled` and `auth.continuation` (intent + path kind only; no tokens).

## Fixture vs live

- Fixture mode still skips `/auth/login` to `/` (no Keycloak). Copy on `/login?next=` can be tested.
- Live local sign-in (`POST /auth/dev`) preserves `next` and is used for Playwright journeys. It is not enabled in production.
- Live Keycloak browser registration is the same Core callback path; Playwright does not drive Keycloak in this suite.
- First-run onboarding (`firstRun` on the handoff, `/start`, `POST /me/onboarding`) is documented in [first-run-onboarding.md](./first-run-onboarding.md). It reuses this continuation; it does not add a second token.

## Future extension

New guest actions (booking, forms, polls, RSVP) should call `signIn(path, intent)` with a new allowlisted intent, then resume on the destination page after Core revalidation. Do not add a second continuation system.
