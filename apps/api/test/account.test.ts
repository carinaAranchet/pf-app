import { schema, type Db } from '@pf/db'
import { TERMS_VERSION } from '@pf/shared'
import { getTableName, is } from 'drizzle-orm'
import { PgDialect, PgTable } from 'drizzle-orm/pg-core'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { safeError, sentryRequest } from '../src/lib/errors'
import { exportQuery } from '../src/modules/account/repo'
import * as profiles from '../src/modules/profile/repo'
import { profileRow, setup, USER_ID } from './helpers'

vi.mock('../src/modules/profile/repo')
beforeEach(() => vi.resetAllMocks())

it('la descarga incluye todas las tablas con datos de la persona', () => {
  // El catálogo es común a todos; las claves de los dispositivos son técnicas.
  const excluded = [
    'exercises',
    'exercise_contraindications',
    'exercise_alternatives',
    'push_subscriptions',
  ]
  const tables = Object.values(schema)
    .filter((t) => is(t, PgTable))
    .map((t) => getTableName(t as PgTable))
    .filter((name) => !excluded.includes(name))
  expect(tables.length).toBeGreaterThan(20)
  const { sql, params } = new PgDialect().sqlToQuery(exportQuery(USER_ID))
  for (const name of tables) expect(sql, name).toMatch(new RegExp(`(from|join) ${name} `))
  expect(new Set(params)).toEqual(new Set([USER_ID]))
})

describe('aceptación de los términos', () => {
  it('guarda solo la versión vigente', async () => {
    vi.mocked(profiles.ensureProfile).mockResolvedValue(profileRow() as never)
    vi.mocked(profiles.updateProfile).mockResolvedValue(
      profileRow({ termsVersion: TERMS_VERSION }) as never,
    )
    const { call } = await setup()
    const accept = (version: string) =>
      call('/v1/profile/terms', { method: 'POST', body: JSON.stringify({ version }) })
    expect((await accept('2020-01-01')).status).toBe(400)
    expect(profiles.updateProfile).not.toHaveBeenCalled()
    const res = await accept(TERMS_VERSION)
    expect(await res.json()).toMatchObject({ termsVersion: TERMS_VERSION })
  })
})

it('los registros de errores no incluyen los datos de la consulta', () => {
  const cause = Object.assign(new Error('invalid input: "hernia"'), { code: '22P02' })
  const error = Object.assign(new Error('Failed query: insert…\nparams: hernia,72.5', { cause }), {
    query: 'insert into user_restrictions values ($1, $2)',
    params: ['hernia', 72.5],
  })
  const safe = safeError(error)
  expect(`${safe.stack}${safe.message}`).toContain('(22P02): insert into user_restrictions')
  expect(`${safe.stack}${JSON.stringify(safe)}`).not.toMatch(/hernia|72/)
  expect(safe.cause).toBeUndefined()
  expect(safe.stack).toContain('account.test')
  expect(safeError(new TypeError('x is not a function')).message).toBe('x is not a function')
  expect(safeError({} as Db).message).toBe('Error desconocido')
})

it('arma el pedido a Sentry', async () => {
  const req = sentryRequest('https://clave@o1.ingest.us.sentry.io/42', new Error('x'), 'GET /v1/me')
  expect(req.url).toBe('https://o1.ingest.us.sentry.io/api/42/envelope/')
  expect(req.headers.get('X-Sentry-Auth')).toContain('sentry_key=clave')
  const [header, item, event] = (await req.text()).split('\n').map((l) => JSON.parse(l))
  expect(item).toEqual({ type: 'event' })
  expect(event).toMatchObject({ event_id: header.event_id, tags: { where: 'GET /v1/me' } })
})
