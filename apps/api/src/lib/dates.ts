/** Postgres devuelve "2026-12-24 10:00:00+00", que Safari no siempre interpreta. Lo pasa a ISO. */
export const toIso = (timestamp: string) => new Date(timestamp).toISOString()
