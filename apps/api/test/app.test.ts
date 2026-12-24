import { beforeAll, describe, expect, it, vi } from 'vitest'
import { env, profileRow, setup, USER_ID, type TestContext } from './helpers'

vi.mock('../src/modules/profile/repo', () => ({
  ensureProfile: vi.fn(async () => profileRow()),
  listEquipment: vi.fn(async () => []),
  listRestrictions: vi.fn(async () => []),
}))

let t: TestContext
beforeAll(async () => {
  t = await setup()
})

describe('API: base', () => {
  it('GET /health responde ok', async () => {
    const res = await t.app.request('/health', {}, env)
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ status: 'ok' })
  })

  it('GET /v1/me sin token devuelve 401', async () => {
    const res = await t.app.request('/v1/me', {}, env)
    expect(res.status).toBe(401)
  })

  it('GET /v1/me rechaza un token de otro emisor', async () => {
    const token = await t.sign({}, { issuer: 'https://otro.supabase.co/auth/v1' })
    const res = await t.app.request(
      '/v1/me',
      { headers: { Authorization: `Bearer ${token}` } },
      env,
    )
    expect(res.status).toBe(401)
  })

  it('GET /v1/me con token válido devuelve usuario, perfil, equipamiento y restricciones', async () => {
    const res = await t.call('/v1/me')
    expect(res.status).toBe(200)
    const body = (await res.json()) as Record<string, { id?: string }>
    expect(body.user?.id).toBe(USER_ID)
    expect(body.profile?.id).toBe(USER_ID)
    expect(body).toHaveProperty('equipment', [])
    expect(body).toHaveProperty('restrictions', [])
  })

  it('CORS solo permite orígenes configurados', async () => {
    const ok = await t.app.request('/health', { headers: { Origin: 'http://localhost:5173' } }, env)
    expect(ok.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:5173')
    const bad = await t.app.request('/health', { headers: { Origin: 'https://malo.com' } }, env)
    expect(bad.headers.get('Access-Control-Allow-Origin')).toBeNull()
  })
})
