import type { Metadata } from 'next'

import { RenderParams } from '@/components/RenderParams'
import Link from 'next/link'
import React from 'react'

import { headers as getHeaders } from 'next/headers'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { LoginForm } from '@/components/forms/LoginForm'
import { SilentKeycloakBootstrap } from '@/components/SilentKeycloakBootstrap'
import { redirect } from 'next/navigation'

export default async function Login() {
  const headers = await getHeaders()
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers })

  if (user) {
    redirect(`/account?warning=${encodeURIComponent('You are already logged in.')}`)
  }

  const keycloakOnlyLogin =
    process.env.NEXT_PUBLIC_KEYCLOAK_ONLY_LOGIN === 'true'

  return (
    <div className="container">
      <div className="max-w-xl mx-auto my-12">
        <RenderParams />
        <SilentKeycloakBootstrap flow="customer" />

        <h1 className="mb-4 text-[1.8rem]">Log in</h1>
        <p className="mb-8">
          {`This is where your customers will login to manage their account, review their order history, and more. To manage all users, `}
          <Link href="/admin/collections/users">login to the admin dashboard</Link>.
        </p>

        <a
          href="/api/auth/keycloak?flow=customer"
          style={{
            display: 'block',
            width: '100%',
            padding: '12px 16px',
            marginBottom: '1.5rem',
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
        {!keycloakOnlyLogin && <LoginForm />}
      </div>
    </div>
  )
}

export const metadata: Metadata = {
  description: 'Login or create an account to get started.',
  openGraph: {
    title: 'Login',
    url: '/login',
  },
  title: 'Login',
}
