# Relationships

Core owns Adohi relationships. Membership is one relationship. Follow is another. Collaboration, customer, and subscriber are additional independent relationships.

```text
Actor
  → Relationship (type + state)
    → Target (Space | Principal | Object | Account)
      → Role (only for Space membership)
        → Capability + Policy
```

Authentication is not a relationship. A Keycloak session does not grant Space access.

## Concepts

| Concept | Answers | Source of truth |
| --- | --- | --- |
| Principal | Who is the actor? | `principals` |
| Relationship | What is this actor to this target? | Specialized tables **or** `relationships` |
| Membership | Is this actor an internal Space participant? | `memberships` |
| Role | What formal Space role do they hold? | `role_bindings` (`OWNER` / `ADMIN` / `MEMBER`) |
| Capability | What actions are allowed? | `capability-map.ts` + entitlements |
| Object state | Is this object public/private/published? | The object's own columns |

Do not collapse these into `member = true`.

## Architecture

Specialized tables stay authoritative for their domains:

- `memberships` + `role_bindings` — Space participation and roles
- `space_follows` — Follow a Space
- `invitations` — Invited to a Space

The `relationships` table stores types that do not already have a table:

- `COLLABORATOR` — actor → object (currently collections)
- `CUSTOMER` — actor → Space (Adohi semantic; Vendure remains the commerce record)
- `SUBSCRIBER` — actor → Space (no billing)

`RelationshipsService` **projects** all of the above into `RelationshipFact[]`. It does not replace Membership.

Actor and target types are stored as `actor_type` / `target_type` so Space↔Space and Actor↔Actor rows can exist later without a rewrite. Those directions are **not** product APIs yet.

## Implemented relationship types

| Type | Stored where | States used | Product API |
| --- | --- | --- | --- |
| FOLLOW | `space_follows` | present = ACTIVE | `POST /spaces/:id/follow` |
| MEMBERSHIP | `memberships` | ACTIVE, PENDING, SUSPENDED, REMOVED→REVOKED | join / leave / invite / approve |
| INVITATION | `invitations` | PENDING (and invitation lifecycle) | existing invitation routes |
| COLLABORATOR | `relationships` | ACTIVE, ENDED | collection collaborator routes |
| CUSTOMER | `relationships` (+ commerce session) | ACTIVE | recorded on settled checkout |
| SUBSCRIBER | `relationships` | ACTIVE, ENDED | `POST /spaces/:id/subscribe` |

Not implemented as product features: BLOCK, friendship, partner, Space↔Space parent/child, paid subscriptions, social feed.

## States

On `relationships`: `ACTIVE`, `PENDING`, `PAUSED`, `REVOKED`, `ENDED`, `EXPIRED`.

Follow uses a unique row instead of ENDED (unfollow deletes the follow row; history is in `audit_events`). Membership uses `memberships.status`.

## Authorization

```text
AuthGuard → ContextGuard → CapabilityGuard → InProcessCapabilityPolicy
```

Internal Space APIs still require **ACTIVE membership**. Followers, subscribers, and collection collaborators do not receive `X-Adohi-Space-Id` context.

Object collaboration is checked by `RelationshipsService.hasActive(COLLABORATOR, OBJECT, collectionId)` and does not create a Space MEMBER.

Roles remain contextual. OWNER/ADMIN/MEMBER of Space A never apply to Space B.

The browser cannot assign `OWNERSHIP`, `ADMINISTRATION`, `MEMBERSHIP`, or `FOLLOW` through the generic relationship table (`assertMutableStoredType`).

## Join policy

`space.join_policy`:

- `invite_only` — invitation required
- `anyone` — immediate MEMBER
- `approval_required` — membership `PENDING`, no role bindings, until `POST /memberships/:id/approve`

Follow never creates membership.

## Removal

Removing a membership sets `REMOVED`, deletes that Space's role bindings, and leaves follows, subscribers, customers, collaborators, Principal, and other Spaces intact.

The next request with `X-Adohi-Space-Id` for that Space is `403 INVALID_CONTEXT`. Public profile remains available if the Space is public; primary relationship becomes FOLLOWER if they still follow.

## APIs

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/v1/me/relationships` | Projected facts for the current Principal |
| GET | `/api/v1/spaces/:id/relationship` | Facts for this actor and Space (no membership required) |
| POST | `/api/v1/spaces/:id/subscribe` | Public/unlisted non-personal Spaces |
| POST | `/api/v1/spaces/:id/unsubscribe` | Idempotent |
| GET | `/api/v1/me/collaborations` | Collections this actor collaborates on |
| GET | `/api/v1/me/collaborations/:collectionId` | Collaborator-only collection read |
| GET/POST/DELETE | `/api/v1/collections/:id/collaborators` | Grant requires `tools.manage` in the owning Space |
| POST | `/api/v1/memberships/:id/approve` | Owner/admin; pending join only |

Existing follow / join / leave / invitation routes are unchanged.

## Database

Migration `1767048000000-Relationships`. Unique `(actor_type, actor_id, target_type, target_id, relationship_type)`. Re-grant reactivates the same row.

## Examples

Follower + member of a Creator Space: `FOLLOW` + `MEMBERSHIP` facts; primary access label is MEMBER.

Follower + collaborator on a collection: `FOLLOW` + `COLLABORATOR`; not a Space member; internal member APIs stay 403.

Customer + member of a Business Space: checkout writes CUSTOMER; removing membership does not delete the customer row or Vendure orders.

## Future extension points

- Actor↔Actor follow/block (same table, `target_type=PRINCIPAL`)
- Space↔Space partner/parent (same table, `actor_type=SPACE`)
- Object↔Object graph: keep using `object_links`
- Paid subscriber billing: not in Core; only the semantic relationship exists
