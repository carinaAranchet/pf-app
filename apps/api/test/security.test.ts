import { beforeEach, expect, it, vi } from 'vitest'
import * as account from '../src/modules/account/repo'
import { env, setup } from './helpers'

vi.mock('../src/modules/account/repo')
beforeEach(() => vi.resetAllMocks())

const now = () => Math.floor(Date.now() / 1000)
async function remove(amr: unknown) {
  const { app, sign } = await setup()
  const headers = { Authorization: `Bearer ${await sign({ amr })}` }
  return (await app.request('/v1/account', { method: 'DELETE', headers }, env)).status
}

it('borrar la cuenta exige haber ingresado hace poco, aunque el token sea nuevo', async () => {
  expect(await remove([{ method: 'password', timestamp: now() - 3600 }])).toBe(403)
  expect(account.deleteUser).not.toHaveBeenCalled()
  expect(await remove([{ method: 'password', timestamp: now() - 5 }])).toBe(204)
  // Sin `amr` cuenta la emisión del token.
  expect(await remove(undefined)).toBe(204)
})

it('rechaza pedidos enormes', async () => {
  const { call } = await setup()
  const body = JSON.stringify({ displayName: 'x'.repeat(600_000) })
  expect((await call('/v1/profile', { method: 'PATCH', body })).status).toBe(413)
})

it('limita los pedidos por usuario', async () => {
  const { app, sign } = await setup()
  const limit = vi.fn().mockResolvedValue({ success: false })
  const headers = { Authorization: `Bearer ${await sign()}` }
  const res = await app.request('/v1/me', { headers }, { ...env, RATE_LIMITER: { limit } })
  expect(res.status).toBe(429)
})
