import { createMiddleware } from 'hono/factory'
import { exportJWK, generateKeyPair, SignJWT, createLocalJWKSet, type CryptoKey } from 'jose'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app'
import type { AppEnv } from '../src/env'

vi.mock('../src/modules/profile/repo', () => ({
  ensureProfile: vi.fn(async (_db: unknown, id: string) => ({
    id,
    displayName: null,
    birthYear: null,
    heightCm: null,
    weightKg: null,
    activityLevel: null,
    healthDataConsentAt: null,
    onboardingCompletedAt: null,
    createdAt: '2026-12-24T00:00:00.000Z',
    updatedAt: '2026-12-24T00:00:00.000Z',
  })),
}))

const SUPABASE_URL = 'https://test.supabase.co'
const env = {
  SUPABASE_URL,
  ALLOWED_ORIGINS: 'http://localhost:5173',
  DATABASE_URL: 'postgres://unused',
}
const USER_ID = '6f1c2a54-3b7e-4c1d-9a2b-1e2f3a4b5c6d'

let privateKey: CryptoKey
let app: ReturnType<typeof createApp>

async function sign(claims: Record<string, unknown>, opts: { issuer?: string; exp?: string } = {}) {
  return new SignJWT(claims)
    .setProtectedHeader({ alg: 'ES256', kid: 'test' })
    .setSubject(USER_ID)
    .setIssuer(opts.issuer ?? `${SUPABASE_URL}/auth/v1`)
    .setAudience('authenticated')
    .setIssuedAt()
    .setExpirationTime(opts.exp ?? '1h')
    .sign(privateKey)
}

beforeAll(async () => {
  const pair = await generateKeyPair('ES256')
  privateKey = pair.privateKey
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'test', alg: 'ES256' }
  const jwks = createLocalJWKSet({ keys: [jwk] })
  const fakeDb = createMiddleware<AppEnv>(async (c, next) => {
    c.set('db', {} as AppEnv['Variables']['db'])
    await next()
  })
  app = createApp({ resolveKey: () => jwks, dbMiddleware: fakeDb })
})

describe('API', () => {
  it('GET /health responde ok', async () => {
    const res = await app.request('/health', {}, env)
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ status: 'ok' })
  })

  it('GET /v1/me sin token devuelve 401', async () => {
    const res = await app.request('/v1/me', {}, env)
    expect(res.status).toBe(401)
  })

  it('GET /v1/me rechaza un token de otro emisor', async () => {
    const token = await sign({ email: 'a@b.com' }, { issuer: 'https://otro.supabase.co/auth/v1' })
    const res = await app.request('/v1/me', { headers: { Authorization: `Bearer ${token}` } }, env)
    expect(res.status).toBe(401)
  })

  it('GET /v1/me con token válido devuelve usuario y perfil', async () => {
    const token = await sign({ email: 'a@b.com' })
    const res = await app.request('/v1/me', { headers: { Authorization: `Bearer ${token}` } }, env)
    expect(res.status).toBe(200)
    const body = (await res.json()) as { user: { id: string }; profile: { id: string } }
    expect(body.user.id).toBe(USER_ID)
    expect(body.profile.id).toBe(USER_ID)
  })

  it('CORS solo permite orígenes configurados', async () => {
    const ok = await app.request('/health', { headers: { Origin: 'http://localhost:5173' } }, env)
    expect(ok.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:5173')
    const bad = await app.request('/health', { headers: { Origin: 'https://malo.com' } }, env)
    expect(bad.headers.get('Access-Control-Allow-Origin')).toBeNull()
  })
})
