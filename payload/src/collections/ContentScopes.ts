import type { CollectionConfig } from 'payload'

import { adminOrService } from '@/access/adminOrService'

export const ContentScopes: CollectionConfig = {
  slug: 'content-scopes',
  admin: {
    group: 'Content',
    useAsTitle: 'label',
    defaultColumns: ['label', 'kind', 'updatedAt'],
    description: 'Payload-owned content scope. Distinct from Adohi Space ids.',
  },
  access: {
    create: adminOrService,
    delete: adminOrService,
    read: adminOrService,
    update: adminOrService,
  },
  fields: [
    {
      name: 'label',
      type: 'text',
      required: true,
    },
    {
      name: 'kind',
      type: 'select',
      required: true,
      options: [
        { label: 'Space', value: 'space' },
        { label: 'Brand', value: 'brand' },
      ],
    },
    {
      name: 'adohiSpaceId',
      type: 'text',
      admin: {
        description: 'Metadata only. Never the Payload document id.',
      },
    },
    {
      name: 'adohiBrandId',
      type: 'text',
      admin: {
        description: 'Metadata only. Never the Payload document id.',
      },
    },
  ],
}
