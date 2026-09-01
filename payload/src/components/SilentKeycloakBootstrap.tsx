'use client'

import { useEffect } from 'react'

type Props = {
  flow: 'admin' | 'customer'
}

export function SilentKeycloakBootstrap({ flow }: Props) {
  useEffect(() => {
    const key = `payload-silent-sso-attempted:${flow}`

    if (window.sessionStorage.getItem(key)) {
      return
    }

    window.sessionStorage.setItem(key, '1')
    window.location.assign(
      flow === 'customer'
        ? '/api/auth/keycloak?flow=customer&silent=1'
        : '/api/auth/keycloak?silent=1',
    )
  }, [flow])

  return null
}
