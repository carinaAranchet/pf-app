import { describe, expect, it } from 'vitest'
import {
  addDays,
  adherence,
  loadTrend,
  nextRoutineDay,
  saveMeasurementSchema,
  weeklyActivity,
  weekStart,
} from './progress'

// El 24/12/2026 es jueves.
const TODAY = '2026-12-24'

describe('semanas', () => {
  it('empiezan el lunes y cruzan meses y años', () => {
    expect(weekStart(TODAY)).toBe('2026-12-21')
    expect(weekStart('2026-12-21')).toBe('2026-12-21')
    expect(weekStart('2026-12-27')).toBe('2026-12-21')
    expect(weekStart('2027-01-01')).toBe('2026-12-28')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })

  it('cuenta días distintos e incluye las semanas sin entrenar', () => {
    // Empezó un miércoles: esa semana no cuenta para la adherencia.
    const days = ['2026-12-02', '2026-12-07', '2026-12-07', '2026-12-09', '2026-12-22']
    expect(weeklyActivity(days, TODAY, 12)).toEqual([
      { start: '2026-11-30', days: 1, complete: false },
      { start: '2026-12-07', days: 2, complete: true },
      { start: '2026-12-14', days: 0, complete: true },
      { start: '2026-12-21', days: 1, complete: false },
    ])
  })

  it('limita la cantidad de semanas y no muestra nada sin actividad', () => {
    const weeks = weeklyActivity(['2026-01-05', '2026-12-08'], TODAY, 3)
    expect(weeks.map((w) => [w.start, w.days, w.complete])).toEqual([
      ['2026-12-07', 1, true],
      ['2026-12-14', 0, true],
      ['2026-12-21', 0, false],
    ])
    expect(weeklyActivity([], TODAY, 12)).toEqual([])
  })

  it('la adherencia no compensa semanas ni cuenta las incompletas', () => {
    const week = (days: number, complete = true) => ({ start: '', days, complete })
    expect(adherence([week(1, false), week(5), week(0), week(0, false)], 3)).toBe(50)
    expect(adherence([week(1, false)], 3)).toBeNull()
  })
})

describe('nextRoutineDay', () => {
  const day = (id: string, name: string, items = 1) => ({ id, name, items: Array(items).fill(0) })
  const routine = { id: 'r', days: [day('a', 'A'), day('b', 'B'), day('v', 'Vacío', 0)] }
  const done = (routineDayId: string, dayName: string, startedAt: string, routineId = 'r') => ({
    routineId,
    routineDayId,
    dayName,
    startedAt,
  })

  it('empieza por el primero, sigue el orden y saltea los días vacíos', () => {
    expect(nextRoutineDay(routine, [])?.id).toBe('a')
    const first = done('a', 'A', '2026-12-01T10:00:00.000Z')
    expect(nextRoutineDay(routine, [first])?.id).toBe('b')
    const second = done('b', 'B', '2026-12-02T10:00:00.000Z')
    expect(nextRoutineDay(routine, [first, second])?.id).toBe('a')
  })

  it('reconoce el día por el nombre si cambió la versión e ignora otras rutinas', () => {
    const old = done('a-viejo', 'A', '2026-12-01T10:00:00.000Z')
    const other = done('x', 'B', '2026-12-05T10:00:00.000Z', 'otra')
    expect(nextRoutineDay(routine, [other, old])?.id).toBe('b')
  })

  it('con nombres repetidos usa el id', () => {
    const twins = { id: 'r', days: [day('a', 'X'), day('b', 'X'), day('c', 'Y')] }
    expect(nextRoutineDay(twins, [done('b', 'X', '2026-12-01T10:00:00.000Z')])?.id).toBe('c')
  })

  it('sin ejercicios no propone nada', () => {
    expect(nextRoutineDay({ id: 'r', days: [day('v', 'V', 0)] }, [])).toBeNull()
    expect(nextRoutineDay({ id: 'r', days: [] }, [])).toBeNull()
  })
})

describe('loadTrend', () => {
  const set = (
    reps: number | null,
    weightKg: number | null,
    durationSeconds: number | null = null,
  ) => ({
    reps,
    weightKg,
    durationSeconds,
  })
  const log = (date: string, ...sets: ReturnType<typeof set>[]) => ({
    date,
    sets,
    rpe: null,
    pain: null,
  })

  it('toma la mejor serie de cada sesión, en orden cronológico', () => {
    const { metric, points } = loadTrend([
      log('2026-12-08T10:00:00.000Z', set(8, 25), set(10, 25), set(12, 20)),
      log('2026-12-01T10:00:00.000Z', set(8, 20)),
      log('2026-12-01T10:00:00.000Z', set(5, 22.5)),
      log('2026-11-20T10:00:00.000Z', set(15, null)),
    ])
    expect(metric).toBe('weight')
    expect(points.map((p) => [p.value, p.best.reps, p.volumeKg])).toEqual([
      [22.5, 5, 272.5],
      [25, 10, 690],
    ])
  })

  it('sin carga usa repeticiones o tiempo', () => {
    expect(loadTrend([log('2026-12-01', set(12, null), set(0, 0))])).toMatchObject({
      metric: 'reps',
      points: [{ value: 12 }],
    })
    expect(loadTrend([log('2026-12-01', set(null, null, 45))])).toMatchObject({
      metric: 'time',
      points: [{ value: 45 }],
    })
  })
})

it('las medidas necesitan al menos un valor, dentro de los límites', () => {
  const empty = {
    weightKg: null,
    waistCm: null,
    hipCm: null,
    chestCm: null,
    armCm: null,
    thighCm: null,
  }
  expect(saveMeasurementSchema.safeParse(empty).success).toBe(false)
  expect(saveMeasurementSchema.safeParse({ ...empty, weightKg: 70.5 }).success).toBe(true)
  expect(saveMeasurementSchema.safeParse({ ...empty, weightKg: 5 }).success).toBe(false)
})
