import type { ExerciseDetail, ExerciseSummary } from '@pf/shared'
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { api, cachedGet } from '@/lib/api'

export const useCatalogStore = defineStore('catalog', () => {
  const exercises = ref<ExerciseSummary[]>([])
  const loaded = ref(false)
  const details = ref<Record<string, ExerciseDetail>>({})

  async function load(force = false) {
    if (loaded.value && !force) return
    const res = await cachedGet<{ exercises: ExerciseSummary[] }>('/v1/exercises')
    exercises.value = res.exercises
    loaded.value = true
  }

  async function loadDetail(slug: string, force = false): Promise<ExerciseDetail> {
    const cached = details.value[slug]
    if (cached && !force) return cached
    const detail = await cachedGet<ExerciseDetail>(`/v1/exercises/${slug}`)
    details.value = { ...details.value, [slug]: detail }
    return detail
  }

  function applyFavorite(id: string, value: boolean) {
    exercises.value = exercises.value.map((e) => (e.id === id ? { ...e, isFavorite: value } : e))
    for (const [slug, d] of Object.entries(details.value)) {
      if (d.id === id) details.value = { ...details.value, [slug]: { ...d, isFavorite: value } }
    }
  }

  /** Actualización optimista: se marca al instante y se revierte si falla. */
  async function toggleFavorite(id: string, value: boolean) {
    applyFavorite(id, value)
    try {
      await api<null>(`/v1/exercises/${id}/favorite`, { method: value ? 'PUT' : 'DELETE' })
    } catch (e) {
      applyFavorite(id, !value)
      throw e
    }
  }

  /** Las restricciones cambiaron: hay que recalcular conflictos. */
  function invalidate() {
    loaded.value = false
    details.value = {}
  }

  /** Al cerrar sesión: no dejar datos del usuario anterior. */
  function clear() {
    invalidate()
    exercises.value = []
  }

  return { exercises, loaded, details, load, loadDetail, toggleFavorite, invalidate, clear }
})
