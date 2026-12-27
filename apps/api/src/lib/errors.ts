/**
 * Copia del error sin datos personales. Drizzle agrega al mensaje los valores de la consulta y
 * Postgres los pone en `detail`: ninguno de los dos tiene que llegar a los registros.
 */
export function safeError(error: unknown): Error {
  if (!(error instanceof Error)) return new Error('Error desconocido')
  const { cause } = error
  const isQuery = 'query' in error && 'params' in error
  const code = cause instanceof Error && 'code' in cause ? String(cause.code) : 'sin código'
  // El mensaje de Postgres también puede citar el valor ("invalid input syntax…"): queda el código.
  const safe = new Error(isQuery ? `Falló una consulta (${code}): ${error.query}` : error.message)
  safe.name = error.name
  // Las líneas del código, sin el encabezado, que repite el mensaje original.
  const frames = error.stack?.split('\n').filter((line) => /^\s+at /.test(line)) ?? []
  safe.stack = [`${safe.name}: ${safe.message}`, ...frames].join('\n')
  return safe
}

/** Evento con el formato de Sentry: https://develop.sentry.dev/sdk/data-model/envelopes/ */
export function sentryRequest(dsn: string, error: Error, where: string): Request {
  const { protocol, host, pathname, username } = new URL(dsn)
  const event_id = crypto.randomUUID().replaceAll('-', '')
  const event = {
    event_id,
    timestamp: Date.now() / 1000,
    platform: 'javascript',
    level: 'error',
    tags: { where },
    // El mensaje de una consulta trae su SQL: sin esto, cada variante sería un problema distinto.
    fingerprint: [where, error.name, error.message],
    exception: { values: [{ type: error.name, value: error.message }] },
    extra: { stack: error.stack },
  }
  return new Request(`${protocol}//${host}/api${pathname}/envelope/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-sentry-envelope',
      'X-Sentry-Auth': `Sentry sentry_version=7, sentry_client=pf-api/1.0, sentry_key=${username}`,
    },
    body: [{ event_id }, { type: 'event' }, event].map((part) => JSON.stringify(part)).join('\n'),
  })
}

/**
 * Registra un error inesperado en Workers Logs y, si hay `SENTRY_DSN`, en Sentry. `where` dice de
 * dónde viene ("GET /v1/goals/:id"), sin identificadores.
 */
export async function reportError(error: unknown, where: string, dsn?: string): Promise<void> {
  const safe = safeError(error)
  console.error(`[${where}]`, safe)
  if (!dsn) return
  try {
    const res = await fetch(sentryRequest(dsn, safe, where))
    await res.body?.cancel()
  } catch {
    // Si Sentry no responde, el error ya quedó en los registros.
  }
}

/** Errores de Postgres que provoca un pedido mal armado, no una falla nuestra. */
export function invalidData(error: Error): { status: 400 | 409; message: string } | null {
  switch ((error.cause as { code?: string } | undefined)?.code) {
    case '22021': // carácter nulo en un texto
      return { status: 400, message: 'El texto tiene caracteres inválidos.' }
    case '23505': // identificador repetido
      return { status: 409, message: 'Ese dato ya existe.' }
    default:
      return null
  }
}
