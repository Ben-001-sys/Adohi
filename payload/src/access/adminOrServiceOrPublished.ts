import type { Access } from 'payload'

import { checkRole } from '@/access/utilities'

export const adminOrServiceOrPublished: Access = ({ req: { user } }) => {
  if (user && checkRole(['admin', 'service'], user)) {
    return true
  }
  return {
    _status: {
      equals: 'published',
    },
  }
}
