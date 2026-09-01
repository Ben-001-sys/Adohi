import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { describe, it, beforeAll, expect } from 'vitest'

let payload: Payload

describe('API', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
  })

  it('fetches users', async () => {
    const users = await payload.find({
      collection: 'users',
    })
    expect(users).toBeDefined()
  })

  it('drafts, publishes, and versions an article inside a content scope', async () => {
    const scope = await payload.create({
      collection: 'content-scopes',
      data: { label: 'Space A', kind: 'space', adohiSpaceId: 'space-a' },
      overrideAccess: true,
    })
    const draft = await payload.create({
      collection: 'articles',
      data: {
        title: 'Draft article',
        contentScope: scope.id,
        editorialState: 'draft',
        _status: 'draft',
      },
      draft: true,
      overrideAccess: true,
    })
    expect(draft._status).toBe('draft')

    const published = await payload.update({
      collection: 'articles',
      id: draft.id,
      data: { _status: 'published', editorialState: 'published' },
      overrideAccess: true,
    })
    expect(published._status).toBe('published')

    const unpublished = await payload.update({
      collection: 'articles',
      id: draft.id,
      data: { _status: 'draft', editorialState: 'draft' },
      overrideAccess: true,
    })
    expect(unpublished._status).toBe('draft')

    const versions = await payload.findVersions({
      collection: 'articles',
      where: { parent: { equals: draft.id } },
      overrideAccess: true,
    })
    expect(versions.totalDocs).toBeGreaterThan(0)
  })

  it('keeps draft articles isolated by content scope', async () => {
    const scopeA = await payload.create({
      collection: 'content-scopes',
      data: { label: 'Scope A', kind: 'space', adohiSpaceId: 'iso-a' },
      overrideAccess: true,
    })
    const scopeB = await payload.create({
      collection: 'content-scopes',
      data: { label: 'Scope B', kind: 'space', adohiSpaceId: 'iso-b' },
      overrideAccess: true,
    })
    await payload.create({
      collection: 'articles',
      data: { title: 'A only', contentScope: scopeA.id, _status: 'draft' },
      draft: true,
      overrideAccess: true,
    })
    await payload.create({
      collection: 'articles',
      data: { title: 'B only', contentScope: scopeB.id, _status: 'draft' },
      draft: true,
      overrideAccess: true,
    })
    const scoped = await payload.find({
      collection: 'articles',
      draft: true,
      overrideAccess: true,
      where: { contentScope: { equals: scopeA.id } },
    })
    expect(scoped.docs.every((doc) => doc.title === 'A only' || String(doc.contentScope) === String(scopeA.id) || (typeof doc.contentScope === 'object' && doc.contentScope && 'id' in doc.contentScope && doc.contentScope.id === scopeA.id))).toBe(true)
    expect(scoped.docs.some((doc) => doc.title === 'B only')).toBe(false)
  })

  it('links media to a content scope', async () => {
    const scope = await payload.create({
      collection: 'content-scopes',
      data: { label: 'Media scope', kind: 'brand', adohiBrandId: 'brand-1' },
      overrideAccess: true,
    })
    const media = await payload.create({
      collection: 'media',
      data: {
        alt: 'scoped image',
        contentScope: scope.id,
      },
      file: {
        data: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
          'base64',
        ),
        mimetype: 'image/png',
        name: 'scope.png',
        size: 70,
      },
      overrideAccess: true,
    })
    expect(media.alt).toBe('scoped image')
    const related =
      typeof media.contentScope === 'object' && media.contentScope
        ? media.contentScope.id
        : media.contentScope
    expect(String(related)).toBe(String(scope.id))
  })
})
