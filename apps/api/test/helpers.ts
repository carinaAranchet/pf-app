import { createMiddleware } from 'hono/factory'
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type CryptoKey } from 'jose'
import { createApp } from '../src/app'
import type { AppEnv } from '../src/env'

export const SUPABASE_URL = 'https://test.supabase.co'
export const USER_ID = '6f1c2a54-3b7e-4c1d-9a2b-1e2f3a4b5c6d'
export const env = {
  SUPABASE_URL,
  ALLOWED_ORIGINS: 'http://localhost:5173',
  DATABASE_URL: 'postgres://unused',
}

export interface TestContext {
  app: ReturnType<typeof createApp>
  sign: (claims?: Record<string, unknown>, opts?: { issuer?: string }) => Promise<string>
  /** Hace un request autenticado con un token válido. */
  call: (path: string, init?: RequestInit) => Promise<Response>
}

export async function setup(): Promise<TestContext> {
  const pair = await generateKeyPair('ES256')
  const privateKey: CryptoKey = pair.privateKey
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'test', alg: 'ES256' }
  const jwks = createLocalJWKSet({ keys: [jwk] })
  const fakeDb = createMiddleware<AppEnv>(async (c, next) => {
    c.set('db', {} as AppEnv['Variables']['db'])
    await next()
  })
  const app = createApp({ resolveKey: () => jwks, dbMiddleware: fakeDb })

  const sign: TestContext['sign'] = (claims = { email: 'a@b.com' }, opts = {}) =>
    new SignJWT(claims)
      .setProtectedHeader({ alg: 'ES256', kid: 'test' })
      .setSubject(USER_ID)
      .setIssuer(opts.issuer ?? `${SUPABASE_URL}/auth/v1`)
      .setAudience('authenticated')
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(privateKey)

  const call: TestContext['call'] = async (path, init = {}) => {
    const headers = new Headers(init.headers)
    headers.set('Authorization', `Bearer ${await sign()}`)
    if (init.body) headers.set('Content-Type', 'application/json')
    return app.request(path, { ...init, headers }, env)
  }

  return { app, sign, call }
}

export function profileRow(overrides: Record<string, unknown> = {}) {
  return {
    id: USER_ID,
    displayName: null,
    birthYear: null,
    heightCm: null,
    weightKg: null,
    activityLevel: null,
    trainingGoal: null,
    daysPerWeek: null,
    sessionMinutes: null,
    termsVersion: null,
    termsAcceptedAt: null,
    healthDataConsentAt: null,
    onboardingCompletedAt: null,
    createdAt: '2026-12-24T00:00:00.000Z',
    updatedAt: '2026-12-24T00:00:00.000Z',
    ...overrides,
  }
}
