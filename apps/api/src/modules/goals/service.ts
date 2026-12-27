import type { Db } from '@pf/db'
import {
  addDays,
  GOAL_LIMITS,
  weightGoalIssue,
  type Goal,
  type GoalInput,
  type GoalPoint,
  type GoalStatus,
} from '@pf/shared'
import { HTTPException } from 'hono/http-exception'
import { localDay } from '../../lib/dates'
import * as catalog from '../catalog/service'
import { assertHealthConsent, getMe } from '../profile/service'
import * as repo from './repo'

const notFound = () => new HTTPException(404, { message: 'No encontramos ese objetivo.' })

/** Objetivos con su avance, calculado con los registros disponibles (RF-067). */
export async function listGoals(db: Db, userId: string, utcOffset: number): Promise<Goal[]> {
  const rows = await repo.listGoals(db, userId)
  const using = (metric: Goal['metric']) => rows.filter((g) => g.metric === metric)
  const [entries, weights, sessions, measurements] = await Promise.all([
    repo.listEntries(
      db,
      [...using('manual'), ...using('habit')].map((g) => g.id),
    ),
    repo.listBestWeights(db, userId, [
      ...new Set(using('exercise_weight').flatMap((g) => g.exerciseId ?? [])),
    ]),
    using('sessions').length ? repo.listSessionStarts(db, userId) : [],
    using('measurement').length ? repo.listMeasurements(db, userId) : [],
  ])

  return rows.map((g) => {
    const until = g.closedAt ? localDay(g.closedAt, utcOffset) : null
    const counts = (date: string) => date >= g.startDate && (!until || date <= until)
    let history: GoalPoint[]
    let current: number | null
    switch (g.metric) {
      case 'exercise_weight': {
        history = weights
          .filter((w) => w.exerciseId === g.exerciseId)
          .map((w) => ({ date: localDay(w.at, utcOffset), value: w.value }))
          .filter((p) => counts(p.date))
        // Un día más liviano no borra lo logrado.
        current = history.length ? Math.max(...history.map((p) => p.value)) : null
        break
      }
      case 'sessions': {
        history = sessions
          .map((at) => localDay(at, utcOffset))
          .filter(counts)
          .map((date, i) => ({ date, value: i + 1 }))
        current = history.length
        break
      }
      case 'measurement': {
        history = measurements.flatMap((m) => {
          const value = m[g.measurement!]
          return value !== null && counts(m.date) ? [{ date: m.date, value }] : []
        })
        current = history.at(-1)?.value ?? null
        break
      }
      case 'manual':
      case 'habit': {
        // Lo que se anotó a mano se muestra siempre, aunque después se corrija el inicio.
        history = entries
          .filter((e) => e.goalId === g.id)
          .map(({ date, value }) => ({ date, value }))
        current = g.metric === 'habit' ? null : (history.at(-1)?.value ?? null)
      }
    }
    return {
      id: g.id,
      title: g.title,
      category: g.category,
      metric: g.metric,
      unit: g.unit,
      exerciseId: g.exerciseId,
      exerciseName: g.exerciseName,
      measurement: g.measurement,
      startValue: g.startValue,
      targetValue: g.targetValue,
      startDate: g.startDate,
      targetDate: g.targetDate,
      milestones: g.milestones,
      status: g.status,
      current,
      history,
    }
  })
}

async function check(db: Db, userId: string, input: GoalInput) {
  if (input.metric === 'measurement') {
    await assertHealthConsent(db, userId)
    const { profile } = await getMe(db, { id: userId, email: null })
    const issue = weightGoalIssue(input, profile.heightCm)
    if (issue) throw new HTTPException(400, { message: issue })
  }
  if (input.exerciseId) {
    const found = await catalog.getExerciseSummaries(db, userId, [input.exerciseId])
    if (!found.has(input.exerciseId)) {
      throw new HTTPException(400, { message: 'No encontramos ese ejercicio.' })
    }
  }
}

async function assertRoom(db: Db, userId: string) {
  if ((await repo.countOpen(db, userId)) >= GOAL_LIMITS.open) {
    throw new HTTPException(409, {
      message: `Llegaste a ${GOAL_LIMITS.open} objetivos en curso. Completá o cancelá alguno.`,
    })
  }
}

export async function createGoal(db: Db, userId: string, input: GoalInput): Promise<string> {
  await check(db, userId, input)
  await assertRoom(db, userId)
  return repo.insertGoal(db, userId, input)
}

export async function updateGoal(db: Db, userId: string, id: string, input: GoalInput) {
  const goal = await repo.findGoal(db, userId, id)
  if (!goal) throw notFound()
  // Los registros anotados quedarían sin sentido.
  if (goal.metric !== input.metric) {
    throw new HTTPException(400, { message: 'No se puede cambiar cómo se mide un objetivo.' })
  }
  await check(db, userId, input)
  await repo.updateGoal(db, userId, id, input)
}

/** Pausar, retomar, completar o cancelar (RF-069). */
export async function setStatus(db: Db, userId: string, id: string, status: GoalStatus) {
  const goal = await repo.findGoal(db, userId, id)
  if (!goal) throw notFound()
  const isClosed = (s: GoalStatus) => s === 'completed' || s === 'cancelled'
  if (isClosed(goal.status) && !isClosed(status)) await assertRoom(db, userId)
  await repo.setStatus(db, userId, id, status, isClosed(status) ? new Date().toISOString() : null)
}

export async function deleteGoal(db: Db, userId: string, id: string) {
  if (!(await repo.deleteGoal(db, userId, id))) throw notFound()
}

async function openForEntries(db: Db, userId: string, id: string) {
  const goal = await repo.findGoal(db, userId, id)
  if (!goal) throw notFound()
  if (goal.metric !== 'manual' && goal.metric !== 'habit') {
    throw new HTTPException(400, { message: 'El avance de este objetivo se calcula solo.' })
  }
  if (goal.closedAt) {
    throw new HTTPException(409, { message: 'Este objetivo ya está cerrado. Retomalo primero.' })
  }
  return goal
}

export async function saveEntry(db: Db, userId: string, id: string, date: string, value: number) {
  const goal = await openForEntries(db, userId, id)
  // Un día de margen: en algunos husos horarios ya es mañana.
  if (date > addDays(new Date().toISOString().slice(0, 10), 1)) {
    throw new HTTPException(400, { message: 'La fecha no puede ser futura.' })
  }
  await repo.saveEntry(db, id, date, goal.metric === 'habit' ? 1 : value)
}

export async function deleteEntry(db: Db, userId: string, id: string, date: string) {
  await openForEntries(db, userId, id)
  await repo.deleteEntry(db, id, date)
}
