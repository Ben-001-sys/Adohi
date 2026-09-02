# First-run onboarding

Adohi does not treat account creation as onboarding. Authentication creates a Principal. Onboarding is a short, contextual first experience that gets the person to useful functionality.

```text
Entry
  → understand why the user is here
  → minimal onboarding
  → useful functionality
```

## Entry intents

Entry context is derived from the existing auth continuation path (and allowlisted `intent`). It is not a permanent user type.

| Context | Typical path | First experience |
| --- | --- | --- |
| `PRODUCT` | `/products…`, `/cart`, `/checkout`, `intent=buy` | Commerce: view, save, continue toward checkout |
| `COLLECTION` | `/shared…`, `/collections…` | Save / organize |
| `EVENT_INVITATION` | `/events…`, `/invitations…`, `intent=accept_invitation` | Invitation / RSVP-oriented copy, then return |
| `CREATOR` | `/space…`, `/creator`, `intent=follow` | Creator Space as a visitor |
| `BUSINESS` | `/catalog`, `/orders`, `/customers`, `/members` | Professional Space |
| `DIRECT_SIGNUP` | `/`, `/welcome`, `/login` | Personal utility |

The same Principal can later use Personal, Creator, Business, and Community Spaces. Onboarding only chooses the first useful screen.

## Authentication continuation

Onboarding reuses guest → account continuation. It does not add a parallel onboarding token.

```text
Guest object
  → /auth/login?next=<path + intent>
  → Keycloak (or local sign-in in development)
  → session_handoffs stores return_path + intent
  → POST /auth/session/handoff returns { continue, firstRun }
  → Next /auth/callback
```

- If `firstRun` is true and the destination is home-like (`/`, `/welcome`, `/login`, `/start`), the browser goes to `/start`.
- If `firstRun` is true and the destination is a real object, that object is restored. Home is not used.
- Existing users who already have `metadata.onboardingCompletedAt` skip `/start`.

Refresh, back, and callback retry keep using the existing handoff rules (one-time token, sanitized path, allowlisted intent). An expired or consumed handoff returns the person to login with the original `next` when Core still has it.

## First-run state

Persisted on `principals.metadata.onboardingCompletedAt`.

- Idempotent `POST /api/v1/me/onboarding`
- Tied to the authenticated Principal
- Safe across Spaces (it is not Space-scoped)
- Fixture mode does not use it; `/start` is still viewable

A live first-run banner can appear on contextual destinations until the person continues. It does not block Save / Follow / Join / Accept.

## After onboarding

| Entry | Destination |
| --- | --- |
| Direct signup | `/saved` (Start saving) or `/discover` |
| Product | The product URL |
| Collection | The shared collection URL |
| Invitation / event | The invitation or event URL |
| Creator | The public Space |
| Business | The operational route that was continued |

## Security

- Continuation path and intent stay server-bound on the handoff row.
- Client `next` cannot override the Keycloak callback destination.
- Completing onboarding cannot create a second Principal, Account, Space, or membership.
- `/start` requires an authenticated session in live mode.

## Invitation vs Event RSVP

Core invitations today are Space invitations. There is no separate Event RSVP product. Event invitation onboarding uses that invitation infrastructure and `/events` routes. It does not create a second membership system.

## Buy

Buy continuation still returns to the product. Auto-add-to-cart is not part of onboarding.
