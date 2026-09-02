# Domain Model

Adohi Platform Core foundation entities.

NestJS owns these concepts. Vendure, Payload, and Keycloak do not.

## Principal

An actor known to Adohi. Not a Keycloak user.

| Field | Type | Notes |
| --- | --- | --- |
| id | UUIDv7 | Canonical Adohi identifier |
| status | `PrincipalStatus` | `ACTIVE`, `SUSPENDED`, `DISABLED` |
| createdAt | timestamp | |
| updatedAt | timestamp | |
| metadata | object | Non-authoritative display hints only |

A Principal survives replacement of the external identity provider.

## IdentityReference

Maps an external identity to a Principal.

| Field | Type | Notes |
| --- | --- | --- |
| id | UUIDv7 | |
| principalId | UUIDv7 | |
| provider | `IdentityProviderName` | e.g. `keycloak`, `oidc`, `dev` |
| subject | string | Provider-stable subject |
| status | `IdentityReferenceStatus` | `ACTIVE`, `REVOKED` |
| createdAt / updatedAt | timestamp | |

Unique `(provider, subject)`.

## Account

Ownership container. Not a Space.

| Field | Type | Notes |
| --- | --- | --- |
| id | UUIDv7 | |
| name | string | |
| type | `AccountType` | `PERSONAL`, `CREATOR`, `BUSINESS`, `ORGANIZATION` |
| status | `AccountStatus` | `ACTIVE`, `SUSPENDED`, `ARCHIVED` |
| ownerPrincipalId | UUIDv7 | |
| createdAt / updatedAt | timestamp | |

## Brand

First-class platform brand. Not a theming system.

| Field | Type | Notes |
| --- | --- | --- |
| id | UUIDv7 | |
| name | string | |
| slug | string | Globally unique |
| status | `BrandStatus` | `ACTIVE`, `DISABLED` |
| createdAt / updatedAt | timestamp | |

Seeded brand: name `Adohi`, slug `adohi`.

## Space

Primary contextual workspace. Distinct from Account, Brand, Organization, Membership, commerce store, and CMS tenant.

| Field | Type | Notes |
| --- | --- | --- |
| id | UUIDv7 | |
| accountId | UUIDv7 | |
| brandId | UUIDv7 | |
| name | string | |
| slug | string | Globally unique public identifier. Normalized kebab-case with numeric suffix on collision. |
| type | `SpaceType` | `PERSONAL`, `CREATOR`, `BUSINESS`, `GROUP` |
| status | `SpaceStatus` | `ACTIVE`, `SUSPENDED`, `ARCHIVED` |
| createdAt / updatedAt | timestamp | |

Church, vendor, school, and other catalog types are later.

Visibility and join policy are configuration, not Space columns:

- `space.visibility` — `private | unlisted | public`. Default `private`. Personal Spaces stay private.
- `space.join_policy` — `invite_only | anyone | approval_required`. Default `invite_only`. Public is not the same as joinable.
- `space.description` — optional public profile copy.

## SpaceFollow

Follower relationship. Distinct from Membership.

| Field | Type | Notes |
| --- | --- | --- |
| id | UUIDv7 | |
| principalId | UUIDv7 | |
| spaceId | UUIDv7 | |
| createdAt / updatedAt | timestamp | |

Unique `(principalId, spaceId)`. Following a Space does not create a Membership.

## Relationship

Generic actor→target facts that are not Membership, Follow, or Invitation. See `docs/RELATIONSHIPS.md`.

| Field | Type | Notes |
| --- | --- | --- |
| actorType / actorId | `PRINCIPAL` \| `SPACE` \| `ACCOUNT` | Actor is usually a Principal today |
| targetType / targetId | `SPACE` \| `PRINCIPAL` \| `OBJECT` \| `ACCOUNT` | Object uses `targetKind` (e.g. `collection`) |
| relationshipType | `COLLABORATOR` \| `CUSTOMER` \| `SUBSCRIBER` | Extensible |
| state | `ACTIVE` \| `PENDING` \| `PAUSED` \| `REVOKED` \| `ENDED` \| `EXPIRED` | |
| source | `DIRECT` \| `INVITATION` \| `PURCHASE` \| `SYSTEM` \| `ADMIN` | |

Unique `(actorType, actorId, targetType, targetId, relationshipType)`.

## ActiveContext

Resolved request context. Not a persisted table.

```text
{
  principalId
  accountId
  brandId
  spaceId
  membershipId
}
```

Resolved from the authenticated Principal plus a validated Space hint. The hint is never trusted without an `ACTIVE` membership.

## Membership

Principal ↔ Space relationship.

| Field | Type | Notes |
| --- | --- | --- |
| id | UUIDv7 | |
| principalId | UUIDv7 | |
| spaceId | UUIDv7 | |
| status | `MembershipStatus` | `ACTIVE`, `SUSPENDED`, `PENDING`, `REMOVED` |
| createdAt / updatedAt | timestamp | |

Unique `(principalId, spaceId)`.

## Invitation

Space invitation lifecycle. No email/SMS delivery in this phase.

| Field | Type | Notes |
| --- | --- | --- |
| id | UUIDv7 | |
| spaceId | UUIDv7 | |
| invitedByPrincipalId | UUIDv7 | |
| inviteePrincipalId | UUIDv7 | Required this phase |
| inviteeEmail | string? | Stored only |
| token | string | Opaque |
| intendedRole | `PlatformRole` | |
| expiresAt | timestamp | |
| status | `InvitationStatus` | `PENDING`, `ACCEPTED`, `DECLINED`, `CANCELLED`, `EXPIRED` |
| createdAt / updatedAt | timestamp | |

Transitions: create → accept | decline | cancel | expire. Accept is not repeatable.

## RoleBinding

| Field | Type | Notes |
| --- | --- | --- |
| id | UUIDv7 | |
| principalId | UUIDv7 | |
| spaceId | UUIDv7 | |
| role | `PlatformRole` | `OWNER`, `ADMIN`, `MEMBER` |
| scope | string? | Optional future scope |
| createdAt / updatedAt | timestamp | |

Unique `(principalId, spaceId, role)`.

## Capability

Registry of what the platform can permit.

Initial keys:

- `space.view`
- `space.manage`
- `space.members.view`
- `space.members.manage`
- `profile.manage`
- `account.manage`
- `brand.manage`
- `configuration.manage`
- `audit.view`

Capabilities are distinct from roles and entitlements.

## Entitlement

Grants a capability to a subject. Not a plan/subscription engine.

| Field | Type | Notes |
| --- | --- | --- |
| id | UUIDv7 | |
| subjectType | string | `PRINCIPAL`, `ACCOUNT`, `SPACE`, `MEMBERSHIP` |
| subjectId | UUIDv7 | |
| capability | string | Registry key |
| scopeType / scopeId | optional | |
| source | string | e.g. `manual`, `plan` |
| status | `EntitlementStatus` | `ACTIVE`, `EXPIRED`, `REVOKED` |
| startsAt / expiresAt | timestamp? | |
| createdAt / updatedAt | timestamp | |

## Configuration

Typed, scoped, versioned business configuration.

| Field | Type | Notes |
| --- | --- | --- |
| id | UUIDv7 | |
| key | string | Must exist in the registry |
| value | JSON | Validated against the key definition |
| scopeType | `PLATFORM`, `BRAND`, `ACCOUNT`, `SPACE` | |
| scopeId | UUIDv7? | Null for `PLATFORM` |
| version | integer | Incremented on write |
| status | `ConfigurationStatus` | `ACTIVE`, `DISABLED` |
| createdAt / updatedAt | timestamp | |

Initial keys:

- `space.visibility` — `private | unlisted | public`, scope `SPACE`
- `space.join_policy` — `invite_only | anyone`, scope `SPACE`
- `space.description` — optional string, scope `SPACE`
- `brand.display_name` — string, scope `BRAND`

## AuditEvent

Append-only platform audit record.

| Field | Type | Notes |
| --- | --- | --- |
| id | UUIDv7 | |
| actorPrincipalId | UUIDv7? | |
| action | string | |
| targetType | string | |
| targetId | UUIDv7 | |
| context | object | Space/account/brand snapshot |
| reason | string? | |
| correlationId | string | |
| occurredAt | timestamp | |
| metadata | object | |

No update or delete API.

## ExternalReference

Generic mapping from an Adohi-owned object to an external system. Not a copy of that system's database.

| Field | Type | Notes |
| --- | --- | --- |
| id | UUIDv7 | |
| ownerType | string | |
| ownerId | UUIDv7 | |
| provider | string | |
| externalType | string | |
| externalId | string | |
| scope | string? | |
| metadata | object | |
| createdAt / updatedAt | timestamp | |

Identity mapping uses `IdentityReference`. `ExternalReference` is the generic primitive for Payload documents, content scopes, and later Vendure records.

## Personal tools

Adohi-owned. Not Payload collections.

| Object | Notes |
| --- | --- |
| SavedItem | Capture inbox. Optional ExternalReference |
| Collection / CollectionMember | Members are a saved item or an ExternalReference. `visibility` is `private` (default) or `public`. Public Space profiles list public collections and omit private saved items. Not a Vendure collection. |
| List / ListItem | Checklists |
| Plan / Task / Reminder | One planner. Today is a projection |
| Decision / Candidate / Criterion | Compare and shortlist |
| Note | Personal note attached by `subjectType` + `subjectId` |
| OwnedItem | Remember foundation |
| Share | Unlisted token |
| ObjectLink | Relationship between two Adohi objects |

## Content handle

NestJS stores only an ExternalReference to a Payload document (`provider=payload`, `externalType=document`). Payload owns the body.

## Relationships

```text
Principal 1—* IdentityReference
Principal 1—* Account (as owner)
Account 1—* Space
Brand 1—* Space
Principal *—* Space via Membership
Membership / RoleBinding scoped to Space
Entitlement → Capability
Configuration scoped to PLATFORM | BRAND | ACCOUNT | SPACE
```
