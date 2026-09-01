import type { CollectionConfig } from 'payload'

import { CallToAction } from '@/blocks/CallToAction/config'
import { Content } from '@/blocks/Content/config'
import { Embed } from '@/blocks/Embed/config'
import { Gallery } from '@/blocks/Gallery/config'
import { MediaBlock } from '@/blocks/MediaBlock/config'
import { ProductCollection } from '@/blocks/ProductCollection/config'
import { Quote } from '@/blocks/Quote/config'
import { Video } from '@/blocks/Video/config'
import { adminOrService } from '@/access/adminOrService'
import { adminOrServiceOrPublished } from '@/access/adminOrServiceOrPublished'
import { contentScopeField, editorialStateField } from '@/fields/contentScope'
import { generatePreviewPath } from '@/utilities/generatePreviewPath'
import {
  MetaDescriptionField,
  MetaImageField,
  MetaTitleField,
  OverviewField,
  PreviewField,
} from '@payloadcms/plugin-seo/fields'
import { slugField } from 'payload'

export const Articles: CollectionConfig = {
  slug: 'articles',
  access: {
    create: adminOrService,
    delete: adminOrService,
    read: adminOrServiceOrPublished,
    update: adminOrService,
  },
  admin: {
    group: 'Content',
    defaultColumns: ['title', 'slug', 'contentScope', 'updatedAt'],
    livePreview: {
      url: ({ data, req }) =>
        generatePreviewPath({
          slug: data?.slug,
          collection: 'articles',
          req,
        }),
    },
    preview: (data, { req }) =>
      generatePreviewPath({
        slug: data?.slug as string,
        collection: 'articles',
        req,
      }),
    useAsTitle: 'title',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    contentScopeField(true),
    editorialStateField,
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Content',
          fields: [
            {
              name: 'hero',
              type: 'upload',
              relationTo: 'media',
            },
            {
              name: 'layout',
              type: 'blocks',
              blocks: [Content, MediaBlock, CallToAction, Quote, Embed, ProductCollection, Gallery, Video],
            },
          ],
        },
        {
          name: 'meta',
          label: 'SEO',
          fields: [
            OverviewField({
              titlePath: 'meta.title',
              descriptionPath: 'meta.description',
              imagePath: 'meta.image',
            }),
            MetaTitleField({
              hasGenerateFn: true,
            }),
            MetaImageField({
              relationTo: 'media',
            }),
            MetaDescriptionField({}),
            PreviewField({
              hasGenerateFn: true,
              titlePath: 'meta.title',
              descriptionPath: 'meta.description',
            }),
          ],
        },
      ],
    },
    slugField(),
  ],
  versions: {
    drafts: {
      autosave: true,
    },
    maxPerDoc: 50,
  },
}
