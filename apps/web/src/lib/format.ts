/** Día local "AAAA-MM-DD" de un momento. */
export function localDay(at: string | number | Date = new Date()): string {
  const d = new Date(at)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Muestra un día "AAAA-MM-DD" sin correrlo por el huso horario. */
export function formatDay(day: string, options?: Intl.DateTimeFormatOptions): string {
  return new Date(`${day}T12:00:00`).toLocaleDateString(
    'es-AR',
    options ?? { day: 'numeric', month: 'short' },
  )
}

export const formatNumber = (n: number) => n.toLocaleString('es-AR', { maximumFractionDigits: 2 })

export const formatKg = (n: number) => `${Math.round(n).toLocaleString('es-AR')} kg`

/** 4500 → "1 h 15 min". */
export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60)
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (!h) return `${m} min`
  return m ? `${h} h ${m} min` : `${h} h`
}

/** "" → null; "72,5" → 72.5; si no es un número, NaN. */
export const toNumber = (v: string) => (v.trim() ? Number(v.replace(',', '.')) : null)
