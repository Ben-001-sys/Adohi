import type { Field } from 'payload'

export const contentScopeField = (required = false): Field => ({
  name: 'contentScope',
  type: 'relationship',
  relationTo: 'content-scopes',
  required,
  admin: {
    position: 'sidebar',
    description: 'Payload content scope. Not an Adohi Space id.',
  },
})

export const editorialStateField: Field = {
  name: 'editorialState',
  type: 'select',
  defaultValue: 'draft',
  options: [
    { label: 'Draft', value: 'draft' },
    { label: 'Review', value: 'review' },
    { label: 'Published', value: 'published' },
  ],
  admin: {
    position: 'sidebar',
  },
}
