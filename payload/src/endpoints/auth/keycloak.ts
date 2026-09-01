import { jwtVerify, createRemoteJWKSet, SignJWT } from 'jose'
import type { Endpoint } from 'payload'
import { generatePayloadCookie } from 'payload'

const KEYCLOAK_URL =
  process.env.KEYCLOAK_URL || 'https://keycloak.emma.benuel.dedyn.io'

const KEYCLOAK_REALM =
  process.env.KEYCLOAK_REALM || 'sso-test'

const KEYCLOAK_CLIENT_ID =
  process.env.KEYCLOAK_CLIENT_ID || 'payload'

const KEYCLOAK_CLIENT_SECRET =
  process.env.KEYCLOAK_CLIENT_SECRET || ''

const PAYLOAD_SSO_REDIRECT_URI =
  process.env.PAYLOAD_SSO_REDIRECT_URI ||
  'https://payload.emma.benuel.dedyn.io/api/auth/keycloak/callback'

const PAYLOAD_SERVER_URL =
  process.env.PAYLOAD_PUBLIC_SERVER_URL ||
  'https://payload.emma.benuel.dedyn.io'

const issuer =
  `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}`

const authorizationEndpoint =
  `${issuer}/protocol/openid-connect/auth`

const tokenEndpoint =
  `${issuer}/protocol/openid-connect/token`

const jwks = createRemoteJWKSet(
  new URL(`${issuer}/protocol/openid-connect/certs`),
)

const randomState = () => crypto.randomUUID()

type SSOFlow = 'admin' | 'customer'

const getFlow = (value: string | null): SSOFlow => {
  return value === 'customer' ? 'customer' : 'admin'
}

export const keycloakAuthEndpoints: Endpoint[] = [
  /*
   * Start Keycloak authentication.
   *
   * Admin:
   *   /api/auth/keycloak
   *
   * Customer:
   *   /api/auth/keycloak?flow=customer
   */
  {
    path: '/auth/keycloak',
    method: 'get',
    handler: async (req) => {
      const flow = getFlow(
        req.searchParams.get('flow'),
      )

      const silent = req.searchParams.get('silent') === '1'

      const cookieHeader = req.headers.get('cookie') || ''
      const hasSilentAttempt = cookieHeader
        .split(';')
        .some((cookie) => cookie.trim().startsWith('payload-sso-attempted='))

      if (silent && hasSilentAttempt) {
        return Response.redirect(
          flow === 'customer'
            ? `${PAYLOAD_SERVER_URL}/login`
            : `${PAYLOAD_SERVER_URL}/admin`,
          302,
        )
      }

      const state = silent
        ? `silent:${randomState()}`
        : randomState()

      const params = new URLSearchParams({
        client_id: KEYCLOAK_CLIENT_ID,
        response_type: 'code',
        scope: 'openid profile email',
        redirect_uri: PAYLOAD_SSO_REDIRECT_URI,
        state,
        ...(silent ? { prompt: 'none' } : {}),
      })

      const response = new Response(null, {
        status: 302,
        headers: {
          Location:
            `${authorizationEndpoint}?${params.toString()}`,
        },
      })

      /*
       * OAuth state protection.
       */
      response.headers.append(
        'Set-Cookie',
        `payload-sso-state=${state}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=600`,
      )

      /*
       * Remember whether this authentication attempt
       * came from the Admin Panel or the customer site.
       */
      response.headers.append(
        'Set-Cookie',
        `payload-sso-flow=${flow}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=600`,
      )

      if (silent) {
        response.headers.append(
          'Set-Cookie',
          'payload-sso-attempted=1; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=600',
        )
      }

      return response
    },
  },

  /*
   * Keycloak OAuth callback.
   */
  {
    path: '/auth/keycloak/callback',
    method: 'get',
    handler: async (req) => {
      const code = req.searchParams.get('code')
      const state = req.searchParams.get('state')
      const error = req.searchParams.get('error')

      /*
       * Read authentication cookies.
       */
      const cookieHeader =
        req.headers.get('cookie') || ''

      const cookies = cookieHeader
        .split(';')
        .map((cookie) => cookie.trim())

      const stateCookie = cookies.find(
        (cookie) =>
          cookie.startsWith('payload-sso-state='),
      )

      const flowCookie = cookies.find(
        (cookie) =>
          cookie.startsWith('payload-sso-flow='),
      )

      const storedState =
        stateCookie?.split('=')[1]

      const flow =
        flowCookie?.split('=')[1] === 'customer'
          ? 'customer'
          : 'admin'

      const silent = state?.startsWith('silent:') === true

      if (error && silent) {
        return Response.redirect(
          flow === 'customer'
            ? `${PAYLOAD_SERVER_URL}/login`
            : `${PAYLOAD_SERVER_URL}/admin`,
          302,
        )
      }

      if (error) {
        return new Response(
          `Keycloak authentication failed: ${error}`,
          { status: 401 },
        )
      }

      if (!code || !state) {
        return new Response(
          'Missing authorization code or state',
          { status: 400 },
        )
      }

      /*
       * CSRF/state validation.
       */
      if (
        !storedState ||
        storedState !== state
      ) {
        return new Response(
          'Invalid OAuth state',
          { status: 400 },
        )
      }

      /*
       * Exchange authorization code for tokens.
       */
      const tokenParams = new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: KEYCLOAK_CLIENT_ID,
        client_secret: KEYCLOAK_CLIENT_SECRET,
        redirect_uri: PAYLOAD_SSO_REDIRECT_URI,
        code,
      })

      const tokenResponse = await fetch(
        tokenEndpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type':
              'application/x-www-form-urlencoded',
            Accept: 'application/json',
          },
          body: tokenParams.toString(),
        },
      )

      if (!tokenResponse.ok) {
        const text =
          await tokenResponse.text()

        console.error(
          'Keycloak token exchange failed:',
          text,
        )

        return new Response(
          'Keycloak token exchange failed',
          { status: 401 },
        )
      }

      const tokenData =
        await tokenResponse.json()

      const idToken =
        tokenData.id_token

      if (!idToken) {
        return new Response(
          'Keycloak did not return an ID token',
          { status: 401 },
        )
      }

      /*
       * Validate Keycloak ID token.
       */
      const { payload: identity } =
        await jwtVerify(
          idToken,
          jwks,
          {
            issuer,
            audience: KEYCLOAK_CLIENT_ID,
          },
        )

      const email =
        typeof identity.email === 'string'
          ? identity.email.toLowerCase()
          : null

      if (!email) {
        return new Response(
          'Keycloak identity does not contain an email',
          { status: 403 },
        )
      }

      /*
       * Find an existing Payload user.
       */
      const existingUsers =
        await req.payload.find({
          collection: 'users',
          where: {
            email: {
              equals: email,
            },
          },
          limit: 1,
          depth: 0,
          overrideAccess: true,
        })

      let user =
        existingUsers.docs[0]

      /*
       * CUSTOMER FLOW
       *
       * If this is a customer login and the user does not
       * exist yet, create a customer account.
       */
      if (!user && flow === 'customer') {
        const generatedPassword =
          `${crypto.randomUUID()}Aa!1`

        user =
          await req.payload.create({
            collection: 'users',
            data: {
              email,
              name:
                typeof identity.name === 'string'
                  ? identity.name
                  : typeof identity.preferred_username ===
                      'string'
                    ? identity.preferred_username
                    : email.split('@')[0],
              password: generatedPassword,
              roles: ['customer'],
            },
            overrideAccess: true,
          })
      }

      /*
       * ADMIN FLOW
       *
       * Admin SSO must NOT create arbitrary admins.
       *
       * The admin must already exist in Payload and have
       * the admin role.
       */
      if (!user && flow === 'admin') {
        return new Response(
          'No Payload administrator is associated with this Keycloak account',
          { status: 403 },
        )
      }

      if (!user) {
        return new Response(
          'Unable to resolve Payload user',
          { status: 403 },
        )
      }

      /*
       * Admin SSO requires the admin role.
       */
      if (flow === 'admin') {
        const roles =
          Array.isArray(user.roles)
            ? user.roles
            : []

        if (!roles.includes('admin')) {
          return new Response(
            'Payload user is not an administrator',
            { status: 403 },
          )
        }
      }

      /*
       * Customer SSO:
       *
       * Existing users are allowed to continue.
       *
       * We intentionally do NOT modify their roles here.
       *
       * Therefore:
       *
       * admin remains admin
       * customer remains customer
       */
      const now =
        Math.floor(Date.now() / 1000)

      const expiration =
        now + 1209600

      /*
       * Create a Payload-native JWT.
       */
      const payloadToken =
        await new SignJWT({
          collection: 'users',
          id: String(user.id),
        })
          .setProtectedHeader({
            alg: 'HS256',
            typ: 'JWT',
          })
          .setIssuedAt(now)
          .setExpirationTime(expiration)
          .sign(
            new TextEncoder().encode(
              req.payload.secret,
            ),
          )

      /*
       * Generate Payload's native authentication cookie.
       */
      const usersCollection =
        req.payload.collections.users

      const cookie =
        generatePayloadCookie({
          collectionAuthConfig:
            usersCollection.config.auth,
          cookiePrefix:
            req.payload.config.cookiePrefix,
          token: payloadToken,
        })

      /*
       * Redirect according to authentication flow.
       */
      const destination =
        flow === 'customer'
          ? `${PAYLOAD_SERVER_URL}/account`
          : `${PAYLOAD_SERVER_URL}/admin`

      const response =
        new Response(null, {
          status: 302,
          headers: {
            Location: destination,
          },
        })

      response.headers.append(
        'Set-Cookie',
        cookie,
      )

      /*
       * Clear OAuth state cookies.
       */
      response.headers.append(
        'Set-Cookie',
        'payload-sso-state=; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0',
      )

      response.headers.append(
        'Set-Cookie',
        'payload-sso-flow=; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0',
      )

      response.headers.append(
        'Set-Cookie',
        'payload-sso-attempted=; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0',
      )

      return response
    },
  },
]
