/** Postgres devuelve "2026-12-24 10:00:00+00", que Safari no siempre interpreta. Lo pasa a ISO. */
export const toIso = (timestamp: string) => new Date(timestamp).toISOString()

/** Día local "AAAA-MM-DD", con la diferencia con UTC en minutos que informa el cliente. */
export const localDay = (at: string | number, utcOffset: number) =>
  new Date(new Date(at).getTime() + utcOffset * 60_000).toISOString().slice(0, 10)
