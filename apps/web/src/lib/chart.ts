/** Tolerancia para los decimales: 70.1 / 0.1 da 700.9999999999999. */
const EPSILON = 1e-6

/** Marcas redondas (1, 2 o 5 × 10ⁿ) que cubren todos los valores. */
export function niceTicks(min: number, max: number, target = 4): number[] {
  const span = max - min || Math.abs(max) * 0.2 || 1
  const raw = span / target
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= raw * (1 - EPSILON))!
  const first = Math.floor((max === min ? min - span / 2 : min) / step + EPSILON)
  const last = Math.ceil((max === min ? max + span / 2 : max) / step - EPSILON)
  // Se redondea para no arrastrar errores de coma flotante (0.30000000000000004).
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toFixed(6)))
}

export interface ChartPoint {
  x: number
  value: number
  /** Texto del eje, corto. */
  tick: string
  /** Fecha o período completo. */
  label: string
  /** Dato extra que acompaña al valor. */
  detail?: string
}
