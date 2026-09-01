import type { Block } from 'payload'

export const ProductCollection: Block = {
  slug: 'productCollection',
  interfaceName: 'ProductCollectionBlock',
  labels: {
    singular: 'Product Collection',
    plural: 'Product Collections',
  },
  fields: [
    {
      name: 'heading',
      type: 'text',
    },
    {
      name: 'products',
      type: 'array',
      labels: { singular: 'Product', plural: 'Products' },
      fields: [
        {
          name: 'adohiProductId',
          type: 'text',
          required: true,
          admin: {
            description: 'Adohi ExternalReference id for a Vendure product. Vendure remains the catalog authority.',
          },
        },
        {
          name: 'label',
          type: 'text',
        },
      ],
    },
  ],
}
