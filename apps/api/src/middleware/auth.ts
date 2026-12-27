import { createMiddleware } from 'hono/factory'
import { HTTPException } from 'hono/http-exception'
import { createRemoteJWKSet, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose'

export interface AuthUser {
  id: string
  email: string | null
  /** Cuándo ingresó por última vez, en segundos. Renovar el token no lo cambia. */
  authenticatedAt: number
}

/** Clave para verificar tokens. En producción: JWKS remoto de Supabase. En tests: clave local. */
export type KeyResolver = (supabaseUrl: string) => JWTVerifyGetKey

// Cache a nivel de isolate: evita pedir el JWKS en cada request.
const jwksCache = new Map<string, JWTVerifyGetKey>()

/** `amr` lista los ingresos (contraseña, link) con su fecha. Si falta, se usa la emisión del token. */
function authenticatedAt({ amr, iat }: JWTPayload): number {
  const times = (Array.isArray(amr) ? amr : []).flatMap((m: { timestamp?: unknown } | string) =>
    typeof m === 'object' && typeof m?.timestamp === 'number' ? [m.timestamp] : [],
  )
  return times.length ? Math.max(...times) : (iat ?? 0)
}

export const remoteJwks: KeyResolver = (supabaseUrl) => {
  let jwks = jwksCache.get(supabaseUrl)
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`${supabaseUrl}/auth/v1/.well-known/jwks.json`))
    jwksCache.set(supabaseUrl, jwks)
  }
  return jwks
}

/**
 * Valida el access token de Supabase Auth (Authorization: Bearer ...).
 * Requiere que el proyecto use claves de firma asimétricas (JWT Signing Keys), ver docs/SETUP.md.
 */
export function requireAuth(resolveKey: KeyResolver = remoteJwks) {
  return createMiddleware<{
    Bindings: { SUPABASE_URL: string }
    Variables: { user: AuthUser }
  }>(async (c, next) => {
    const header = c.req.header('Authorization')
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined
    if (!token) throw new HTTPException(401, { message: 'Falta el token de acceso' })

    try {
      const { payload } = await jwtVerify(token, resolveKey(c.env.SUPABASE_URL), {
        issuer: `${c.env.SUPABASE_URL}/auth/v1`,
        audience: 'authenticated',
        algorithms: ['ES256', 'RS256'],
      })
      if (!payload.sub) throw new Error('Token sin sub')
      c.set('user', {
        id: payload.sub,
        email: typeof payload.email === 'string' ? payload.email : null,
        authenticatedAt: authenticatedAt(payload),
      })
    } catch {
      throw new HTTPException(401, { message: 'Token inválido o vencido' })
    }

    await next()
  })
}
