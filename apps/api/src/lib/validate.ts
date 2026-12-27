import type { Context } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { z } from 'zod'

/** Lee el cuerpo JSON y lo valida con Zod. Responde 400 con un mensaje claro si no es válido. */
export async function parseJson<T extends z.ZodType>(c: Context, schema: T): Promise<z.infer<T>> {
  let body: unknown
  try {
    body = await c.req.json()
  } catch {
    throw new HTTPException(400, { message: 'El cuerpo de la solicitud no es JSON válido.' })
  }
  const result = schema.safeParse(body)
  if (!result.success) {
    const issue = result.error.issues[0]
    const field = issue?.path.join('.')
    throw new HTTPException(400, {
      message: issue ? `${field ? `${field}: ` : ''}${issue.message}` : 'Datos inválidos.',
    })
  }
  return result.data
}

/** Tope de altas por día: que una sola cuenta no pueda llenar la base (500 MB en el plan gratis). */
export function assertDailyLimit(count: number, limit: number) {
  if (count >= limit) {
    throw new HTTPException(429, { message: 'Llegaste al máximo por hoy. Probá de nuevo mañana.' })
  }
}

/** Valida que un parámetro de ruta sea un UUID. */
export function requireUuid(value: string | undefined): string {
  if (!value || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    throw new HTTPException(400, { message: 'Identificador inválido.' })
  }
  return value
}

/** Valida que un parámetro de ruta sea una fecha real "AAAA-MM-DD". */
export function requireDate(value: string | undefined): string {
  const time = /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') ? Date.parse(`${value}T00:00:00Z`) : NaN
  // "2026-02-30" se interpreta como 2 de marzo: se compara para rechazarla.
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== value) {
    throw new HTTPException(400, { message: 'Fecha inválida.' })
  }
  return value
}

/** Diferencia con UTC en minutos (Argentina: -180). */
export function requireOffset(value: string | undefined): number {
  const offset = Number(value)
  if (!value || !Number.isInteger(offset) || Math.abs(offset) > 840) {
    throw new HTTPException(400, { message: 'utcOffset inválido.' })
  }
  return offset
}

/** Drizzle normalmente parsea los arrays de enums; esto cubre el caso en que lleguen como texto. */
export function asArray<T extends string>(value: T[] | string | null | undefined): T[] {
  if (Array.isArray(value)) return value
  if (typeof value === 'string' && value.startsWith('{') && value.endsWith('}')) {
    const inner = value.slice(1, -1)
    return (inner ? inner.split(',') : []) as T[]
  }
  return []
}
