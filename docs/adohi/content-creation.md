# Content creation

Adohi content creation is an Adohi product flow. Payload remains the document authority. The browser never calls Payload.

```text
Adohi UI
  → NestJS Core /content
  → authorization + Space context
  → content-scope (adohiSpaceId mapping)
  → Payload REST
```

## Content types

MVP types, with presentation aliases that persist as Payload articles or pages:

| Chooser label | Persisted as | Templates |
| --- | --- | --- |
| Article | `article` | Blank Article, Standard Post, Announcement |
| Page | `page` | Blank Page, About Page, Marketing Page |
| Landing Page | `page` | Product, Creator, Campaign |
| Collection Page | `page` | Collection Page |

Additional Payload types can be added to `CONTENT_TYPE_PRESENTATION` / `CONTENT_TEMPLATES` without rewriting the editor. `normalizeContentType` already maps `landing` and `collection-page` to `page`.

## Blocks

Reusable blocks come from Core `GET /content/schema`. The editor is schema-driven.

Supported in the Adohi composer: Rich Text, Image, Gallery (array of images), Video, CTA, Quote, Embed, Product Collection (Vendure/Adohi product ids), Event (reference URL), Collection (Adohi collection URL), plus page-only Banner, Archive, Carousel, Three-item grid, Form.

Event and Collection blocks store a title and href. Core maps them to Payload `embed` so Payload does not own events or universal collections.

Product Collection stores Adohi product references. It does not copy price or inventory into Payload.

## Draft, preview, publish

Payload versions + `_status` + `editorialState` remain the source of truth. Core does not keep a parallel publication table.

| Action | Capability |
| --- | --- |
| View / preview | `content.view` |
| Create / edit / save draft / duplicate | `content.manage` |
| Publish / unpublish | `content.publish` |

Preview uses the same block renderer as the public page, with a Space-authenticated Core preview request. `GET /content/published/:id` 404s unless the document is published. `/read/:id` is the public route and does not show drafts.

## Public URL

After publish, Core returns `publicUrl` as `{FRONTEND_PUBLIC_URL}/read/{id}`. Unpublished documents have `publicUrl: null`.

Share and Save reuse existing `shareObject` and capture APIs. Content can be attached to an Adohi collection as an external reference. Payload collections are not Adohi Universal Collections.

## Media

Upload and list go through Core `/content/media`. Payload stores metadata; object storage stores files. There is no separate Adohi media database.

## Space and content-scope

Core resolves the current Space from the session, not from a client-trusted header for privilege. It ensures a Payload content-scope for `adohiSpaceId`. Cross-Space get/patch/publish is forbidden.

Personal, Creator, and Business Spaces use the same Content system. Personal Space owners with `content.manage` can create pages and articles from Create → Content.

## Testing

- Core: `test/api/tools-and-content.api.spec.ts` (draft, layout, gallery, publish, public URL, cross-space 403, member cannot edit)
- Core: `test/unit/layout-map.spec.ts` (event/collection ↔ embed)
- Frontend live: `e2e/journeys/content-editor.spec.ts` (gated on live Payload)
- Fixture: the same spec covers the create page at a narrow viewport

Live Payload tests stay environment-gated so fixture runs remain usable.
