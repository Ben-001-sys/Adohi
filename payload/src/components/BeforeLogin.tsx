'use client'

import { SilentKeycloakBootstrap } from '@/components/SilentKeycloakBootstrap'

export function BeforeLogin() {
  const keycloakOnlyLogin =
    process.env.NEXT_PUBLIC_KEYCLOAK_ONLY_LOGIN === 'true'

  return (
    <>
      {keycloakOnlyLogin && (
        <style>{
          'body:has(.keycloak-first-login) .login__form { display: none; }'
        }</style>
      )}
      <div
        className={keycloakOnlyLogin ? 'keycloak-first-login' : undefined}
        style={{
          marginBottom: '1.5rem',
          textAlign: 'center',
        }}
      >
      <SilentKeycloakBootstrap flow="admin" />
      <a
        href="/api/auth/keycloak"
        style={{
          display: 'inline-block',
          width: '100%',
          padding: '12px 16px',
          borderRadius: '6px',
          background: '#111',
          color: '#fff',
          textDecoration: 'none',
          fontWeight: 600,
          textAlign: 'center',
        }}
      >
        Continue with Keycloak
      </a>
      </div>
    </>
  )
}
