# Authorization

Platform Core authorization model.

NestJS resolves context. A Policy Decision Point decides. Roles are not checked in controllers.

## Pipeline

```text
Request
  → authenticated Principal
  → ActiveContext
  → Membership
  → RoleBinding
  → Capability + Entitlement
  → PolicyDecisionPoint
  → application service
```

Never trust client-supplied `accountId`, `spaceId`, `role`, `capabilities`, or `entitlements`. Resolve them server-side.

## Authentication

`IdentityProvider` validates a bearer token and returns `{ provider, subject }`.

`IdentityReference` maps that pair to a Principal.

Adapters:

- `OidcJwtIdentityProvider` — JWT via realm JWKS
- `DevIdentityProvider` — `Bearer dev:<principalId>` only when `AUTH_MODE=dev` or in tests

Production must not enable the dev adapter.

## ActiveContext

Resolved per request from:

1. Authenticated Principal
2. Optional Space hint: `X-Adohi-Space-Id` or `PUT /api/v1/me/context`

The hint is valid only when the Principal has an `ACTIVE` membership in that Space.

Suspended, pending, or removed memberships cannot form a context.

## Roles

Foundation roles: `OWNER`, `ADMIN`, `MEMBER`.

Roles are stored as `RoleBinding`. They are not the authorization decision.

## Capabilities

Hard-coded role → capability map (integrity, not configuration):

| Role | Capabilities |
| --- | --- |
| `OWNER` | all foundation capabilities |
| `ADMIN` | all except owner-only last-owner protection |
| `MEMBER` | `space.view`, `space.members.view`, `profile.manage`, `content.view`, `tools.manage`, `share.create`, `commerce.enabled` |

Additional keys: `content.view`, `content.manage`, `content.publish`, `tools.manage`, `share.create`, `commerce.enabled`. OWNER and ADMIN on **BUSINESS** spaces also receive `commerce.products.manage`, `commerce.inventory.manage`, `commerce.orders.manage`, `commerce.promotions.manage`, `commerce.channels.manage`, `commerce.analytics`. Entitlements may add seller keys to MEMBER later.

Entitlements may add capabilities. Clients cannot forge them.

## AuthorizationContext

```text
{
  principal,
  account,
  brand,
  space,
  membership,
  roles,
  capabilities,
  entitlements
}
```

## Policy Decision Point

```ts
interface PolicyDecisionPoint {
  evaluate(
    ctx: AuthorizationContext,
    action: string,
    resource: { type: string; id?: string },
  ): Decision;
}
```

Current adapter: `InProcessCapabilityPolicy`.

Allow when:

- membership is `ACTIVE` (for Space-scoped actions)
- `ctx.capabilities` contains the required capability

Followers, subscribers, and object collaborators are independent relationships. They do not create Space context. See `docs/RELATIONSHIPS.md`.

Cerbos can later implement the same interface.

## HTTP enforcement

- `AuthGuard` — Principal required
- `ActiveContextInterceptor` — resolve and attach context
- `@RequireCapability('space.manage')` — PDP check

Controllers must not write `if (role === 'ADMIN')`.

## Isolation

Space isolation is a security property.

- User A cannot access User B's private Space
- A member cannot perform owner-only actions
- Removed or suspended members cannot access a Space
- A Principal cannot switch into a Space they do not belong to
- A Principal cannot modify another Account they do not own or manage
- Configuration writes require `configuration.manage` in the relevant scope
- Content and personal tools are Space-scoped; forging another Space id is FORBIDDEN
- `content.publish` is required to publish or unpublish
- Payload service credentials do not bypass NestJS capability checks

## Owner-only integrity

The last `OWNER` RoleBinding on a Space cannot be removed.

`ADMIN` cannot remove or demote the last owner.
