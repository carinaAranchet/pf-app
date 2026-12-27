import type { Goal, GoalInput, GoalStatus } from '@pf/shared'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api, cachedGet } from '@/lib/api'

export const useGoalsStore = defineStore('goals', () => {
  const goals = ref<Goal[] | null>(null)
  const active = computed(() => (goals.value ?? []).filter((g) => g.status === 'active'))

  /** Siempre consulta: el avance cambia al entrenar o registrar medidas. */
  async function load() {
    const offset = -new Date().getTimezoneOffset()
    goals.value = (await cachedGet<{ goals: Goal[] }>(`/v1/goals?utcOffset=${offset}`)).goals
  }

  async function write(path: string, method: string, body?: unknown) {
    const res = await api<{ id: string } | undefined>(`/v1/goals${path}`, {
      method,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    // Ya se guardó: si falla la actualización, no es un error de la acción.
    await load().catch(() => {})
    return res
  }

  const create = async (input: GoalInput) => (await write('', 'POST', input))!.id
  const update = (id: string, input: GoalInput) => write(`/${id}`, 'PUT', input)
  const setStatus = (id: string, status: GoalStatus) => write(`/${id}/status`, 'PUT', { status })
  const remove = (id: string) => write(`/${id}`, 'DELETE')
  const saveEntry = (id: string, date: string, value: number) =>
    write(`/${id}/entries/${date}`, 'PUT', { value })
  const removeEntry = (id: string, date: string) => write(`/${id}/entries/${date}`, 'DELETE')

  /** Marca o desmarca un día de un hábito. */
  const toggleDay = (goal: Goal, date: string) =>
    goal.history.some((p) => p.date === date)
      ? removeEntry(goal.id, date)
      : saveEntry(goal.id, date, 1)

  const clear = () => {
    goals.value = null
  }

  return {
    goals,
    active,
    load,
    create,
    update,
    setStatus,
    remove,
    saveEntry,
    removeEntry,
    toggleDay,
    clear,
  }
})
