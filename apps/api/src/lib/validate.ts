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

/** Valida que un parámetro de ruta sea un UUID. */
export function requireUuid(value: string | undefined): string {
  if (!value || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    throw new HTTPException(400, { message: 'Identificador inválido.' })
  }
  return value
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
