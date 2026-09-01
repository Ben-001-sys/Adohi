# Payload Integration

Payload is the Adohi content authority. NestJS is the Platform Control Plane.

This document contains no secrets.

## Roles

| System | Owns |
| --- | --- |
| NestJS Core | Principal, Space, Membership, Capability, ContentService, ExternalReference, Adohi API |
| Payload | Pages, Articles, blocks, media, drafts, versions, publishing, SEO, editorial state, Payload Admin |
| Keycloak | Authentication only |

Payload users are not Adohi Principals. Keycloak `sub` is not a Payload document id.

## Content ownership

Do not copy page body, blocks, or media bytes into NestJS.

```text
Adohi content operation
  → ContentService
  → PayloadContentProvider (HTTP REST)
  → Payload document
  → ExternalReference (provider=payload)
```

## Tenant mapping

Adohi `Space.id` is **not** a Payload tenant id.

Payload has its own `content-scopes` collection. NestJS JIT-creates a scope and stores:

```text
ExternalReference
  ownerType     = Space | Brand
  ownerId       = Adohi UUID
  provider      = payload
  externalType  = content_scope
  externalId    = Payload content-scopes id
```

Content documents relate to that scope. Brand mapping uses `ownerType=Brand` the same way.

## Authentication and authorization

```text
Keycloak → IdentityReference → Principal → ActiveContext
  → Membership → Role → Capability / Entitlement
  → NestJS ContentService
  → Payload HTTP (service credential + scope filter)
```

The Payload service credential is **not** user authorization. NestJS decides ALLOW/DENY first. Every user content call includes the mapped content-scope filter.

## API boundary

Next.js (later) calls the Adohi API on NestJS. It does not call Payload REST/GraphQL and does not import the Payload SDK.

Payload Admin remains for editorial operators. It is not the primary Adohi UI.

## ExternalReference

| Use | provider | externalType |
| --- | --- | --- |
| Space or Brand → content scope | `payload` | `content_scope` |
| Adohi content handle → document | `payload` | `document` |

`IdentityReference` is only for identity subjects.

## Draft, preview, publish, versions

Payload owns `_status` (`draft` | `published`), versions, and optional `editorialState` (`draft` | `review` | `published`). NestJS `preview` reads the draft through the adapter. NestJS does not store a second publishing state.

## Media

Payload Media stays on local disk (`public/media`). A storage adapter can replace that later. NestJS does not become the object store.

## Events

This phase records `AuditEvent` only. No NATS/outbox. Later, Payload publish can become an Adohi event.

## Local API

NestJS and Payload are separate processes. NestJS never uses Payload Local API.

Any future in-process Payload call that serves a user must pass `user` and `overrideAccess: false`. Trusted bootstrap (`ensureContentScope`) is the only internal exception and still writes the ExternalReference mapping.

## Security

- No Payload admin credentials in browser or `frontend/adohi`
- No tokens, cookies, or client secrets in logs
- Cross-Space and cross-scope isolation is enforced in NestJS, then filtered again in Payload

## Future Next.js

```text
Next.js → Adohi API → NestJS → ContentService → Payload
```

Next.js is not coupled to Payload.
