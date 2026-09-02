# Spaces, relationships, and invitations

This document describes the live Adohi Space model as implemented in NestJS Platform Core and the Next.js app. It is not a future product catalog.

## Space model

```text
Principal
  → Account
    → Space
      → Membership / SpaceFollow / Invitation
        → RoleBinding
          → Capability
```

- A **Principal** is the Adohi actor. Keycloak is only an identity reference.
- An **Account** owns Spaces. It is not a login.
- A **Space** is the membership and authorization boundary. Personal vs Business is `Space.type`, not a second identity system.
- **Membership** is the member relationship. **SpaceFollow** is a separate follower row. An invitation is a pending offer, not a membership.
- Roles (`OWNER`, `ADMIN`, `MEMBER`) grant capabilities. NestJS Core enforces them. Next.js only hides actions.

Public URL: `/space/:slug`. Slugs are globally unique kebab-case strings.

Visibility (`private | unlisted | public`) and join policy (`invite_only | anyone`) are Space-scoped configuration. Public is not joinable by default.

Personal Spaces stay private. First login provisions one Personal Space, OWNER membership, and `lastSpaceId`. Repeated login does not create another.

## Relationships (this implementation)

| Relationship | Storage | Meaning |
| --- | --- | --- |
| Visitor | none | Anonymous or authenticated person with no row for this Space |
| Follower | `space_follows` | Follow/unfollow. No Space context, no member capabilities |
| Invitee | `invitations` | Pending offer with an intended role |
| Member | `memberships` + `role_bindings` | Can use Space context (`X-Adohi-Space-Id`) |
| Collaborator / operator | `ADMIN` or `OWNER` role | Manage members, configuration, content |

A person may follow and later join. Follow never becomes membership automatically.

## Invitation lifecycle

```text
Created (PENDING)
  → Accepted (membership + role)
  → Declined
  → Cancelled (revoked by inviter)
  → Expired (lazy on GET/accept after expiresAt)
```

Links use `/invitations/:id` (UUID). A stored `token` exists for future delivery and is never returned by the API.

Already a member: create is rejected; accept returns the existing membership and opens the Space.

Signup continuation: `/invitations/:id` → `signIn(next=/invitations/:id, intent=accept_invitation)` → Keycloak/dev auth → handoff continue → return → server-side accept → `PUT /me/context`.

## Public Space

Anonymous visitors can open `/space/:slug` without signing in. Follow, join, and accept require an account. After login, `?intent=follow|join` continues the action.

Public collections are Adohi collections (`collections.visibility=public`). Private saved items in a public collection are omitted. This is not a Vendure collection.

## Important files

### Core

- [`platform-core/src/spaces/spaces.service.ts`](../../platform-core/src/spaces/spaces.service.ts)
- [`platform-core/src/spaces/spaces.controller.ts`](../../platform-core/src/spaces/spaces.controller.ts)
- [`platform-core/src/spaces/context.guard.ts`](../../platform-core/src/spaces/context.guard.ts)
- [`platform-core/src/spaces/space-slug.ts`](../../platform-core/src/spaces/space-slug.ts)
- [`platform-core/src/memberships/memberships.service.ts`](../../platform-core/src/memberships/memberships.service.ts)
- [`platform-core/src/memberships/memberships.controller.ts`](../../platform-core/src/memberships/memberships.controller.ts)
- [`platform-core/src/configuration/configuration.registry.ts`](../../platform-core/src/configuration/configuration.registry.ts)
- [`platform-core/src/tools/tools.service.ts`](../../platform-core/src/tools/tools.service.ts)
- [`platform-core/src/migrations/1767047000000-PublicSpacesSlugAndCollections.ts`](../../platform-core/src/migrations/1767047000000-PublicSpacesSlugAndCollections.ts)

### Frontend

- [`frontend/adohi/src/app/(app)/space/[slug]/page.tsx`](../../frontend/adohi/src/app/(app)/space/[slug]/page.tsx)
- [`frontend/adohi/src/features/spaces/SpacePages.tsx`](../../frontend/adohi/src/features/spaces/SpacePages.tsx)
- [`frontend/adohi/src/features/spaces/SpaceVisibilitySettings.tsx`](../../frontend/adohi/src/features/spaces/SpaceVisibilitySettings.tsx)
- [`frontend/adohi/src/features/tools/InvitationPage.tsx`](../../frontend/adohi/src/features/tools/InvitationPage.tsx)
- [`frontend/adohi/src/repositories/tools.ts`](../../frontend/adohi/src/repositories/tools.ts)
- [`frontend/adohi/src/middleware.ts`](../../frontend/adohi/src/middleware.ts)

## Remaining limits

- No email/SMS invitation delivery. Share the `acceptUrl`.
- No join-approval / pending-membership policy. Use `invite_only` or `anyone`.
- No extra relationship types (customer, affiliate, advertiser, …).
- Events and requests are still public-route stubs.
- Personal Spaces cannot be made public.

## Roles and removal

`OWNER`, `ADMIN`, and `MEMBER` remain the only persisted roles. Visitor, follower, and invitee are derived.

- ADMIN can manage MEMBER. ADMIN cannot grant ADMIN/OWNER, remove an owner or admin, transfer ownership, or archive a Space.
- OWNER can invite ADMIN, transfer ownership (`POST /spaces/:id/ownership`), and archive.
- Removal sets membership `REMOVED` and deletes that principal's role bindings in the Space. Follows and other Spaces are unchanged.
- The next Core request with that Space id is denied. `GET /me/context` without a Space hint falls back to another active membership.

