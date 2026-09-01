# Adohi API Architecture

The public product API is owned by NestJS Platform Core.

```text
Next.js
   │
   │
   ▼
Adohi API  (/api/v1)
   │
   ▼
NestJS Core
   │
   ├── Identity, Accounts, Spaces, Membership, Authorization
   ├── Capture, Organize, Plan, Decide, Remember, Share
   └── ContentService + integration adapters
            │
            ▼
          Payload
```

**Next.js is not directly coupled to Payload.**

The user interacts with Adohi. They do not choose Payload, Vendure, or Keycloak for everyday work. Payload Admin may exist for CMS operators.

## Request path

```text
Authorization: Bearer | adohi_core_session
X-Adohi-Space-Id (optional)
  → AuthGuard → Principal
  → ContextGuard → ActiveContext
  → CapabilityGuard
  → application service
```

Controllers read `req.principal` and `req.authz` only.

## Content

```text
POST /api/v1/content
  → content.manage
  → ensure Payload content-scope (ExternalReference)
  → Payload REST create
  → ExternalReference provider=payload externalType=document
```

Responses are Adohi-shaped: `id`, `type`, `title`, `space`, `state`, `capabilities`. Payload document ids stay behind the adapter.

## Personal tools

Adohi owns saved items, collections, lists, plans, decisions, notes, owned items, and shares. Payload documents may appear as ExternalReference members. Collections are not Payload collections.

## Hosts

| Surface | URL |
| --- | --- |
| Adohi API | `https://core.adohi.benuel.dedyn.io` |
| Payload Admin | `https://payload.emma.benuel.dedyn.io` |

Do not expose Payload REST as the primary application API.

Contract details live in `docs/API.md`.
