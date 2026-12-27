import { goalUnit, habitStatus, progressPercent, type Goal } from '@pf/shared'
import { formatNumber } from './format'

export const goalPercent = (g: Goal) => progressPercent(g.startValue, g.targetValue, g.current)

export const habitDays = (g: Goal) => g.history.map((p) => p.date)

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Avance en pocas palabras: "70 de 80 kg" o "2 de 4 días esta semana". */
export function goalSummary(goal: Goal, today: string): string {
  if (goal.metric === 'habit') {
    const { thisWeek, streak } = habitStatus(habitDays(goal), today, goal.targetValue)
    const week = `${thisWeek} de ${plural(goal.targetValue, 'día', 'días')} esta semana`
    return streak > 1 ? `${week} · ${streak} semanas seguidas` : week
  }
  const target = `${formatNumber(goal.targetValue)} ${goalUnit(goal)}`
  if (goal.current === null) return `Meta: ${target}`
  // "70 de 80" no se entiende cuando la meta es bajar.
  return goal.targetValue < goal.startValue
    ? `${formatNumber(goal.current)} → ${target}`
    : `${formatNumber(goal.current)} de ${target}`
}

/** Un punto por día: con dos entrenamientos el mismo día, el mejor. */
export function goalPoints(goal: Goal) {
  const byDay = new Map<string, number>()
  for (const { date, value } of goal.history) {
    byDay.set(date, Math.max(value, byDay.get(date) ?? -Infinity))
  }
  return [...byDay].map(([date, value]) => ({ date, value }))
}
