import type {
  CreateRoutineInput,
  RoutineDetail,
  RoutineSummary,
  RoutineVersionSummary,
  UpdateRoutineInput,
} from '@pf/shared'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api, cachedGet } from '@/lib/api'

const post = <T>(path: string, body?: unknown) =>
  api<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })

export const useRoutinesStore = defineStore('routines', () => {
  const routines = ref<RoutineSummary[]>([])
  const loaded = ref(false)
  /** Última copia de cada rutina, para mostrar algo mientras se actualiza. */
  const details = ref<Record<string, RoutineDetail>>({})

  const active = computed(() => routines.value.find((r) => r.isActive) ?? null)

  async function load() {
    const res = await cachedGet<{ routines: RoutineSummary[] }>('/v1/routines')
    routines.value = res.routines
    loaded.value = true
  }

  function remember(routine: RoutineDetail) {
    details.value = { ...details.value, [routine.id]: routine }
    return routine
  }

  /** Siempre consulta la API: los conflictos dependen de las restricciones actuales. */
  async function loadDetail(id: string) {
    return remember(await cachedGet<RoutineDetail>(`/v1/routines/${id}`))
  }

  const create = async (input: CreateRoutineInput) =>
    remember(await post<RoutineDetail>('/v1/routines', input))

  const createFromTemplate = async (templateId: string) =>
    remember(await post<RoutineDetail>('/v1/routines/from-template', { templateId }))

  const save = async (id: string, input: UpdateRoutineInput) =>
    remember(
      await api<RoutineDetail>(`/v1/routines/${id}`, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    )

  const duplicate = async (id: string) =>
    remember(await post<RoutineDetail>(`/v1/routines/${id}/duplicate`))

  async function activate(id: string) {
    await post<void>(`/v1/routines/${id}/activate`)
    routines.value = routines.value.map((r) => ({ ...r, isActive: r.id === id }))
    details.value = Object.fromEntries(
      Object.entries(details.value).map(([key, d]) => [key, { ...d, isActive: key === id }]),
    )
  }

  async function remove(id: string) {
    await api<void>(`/v1/routines/${id}`, { method: 'DELETE' })
    routines.value = routines.value.filter((r) => r.id !== id)
    details.value = Object.fromEntries(Object.entries(details.value).filter(([key]) => key !== id))
  }

  const listVersions = async (id: string) =>
    (await api<{ versions: RoutineVersionSummary[] }>(`/v1/routines/${id}/versions`)).versions

  const getVersion = (id: string, version: number) =>
    api<RoutineDetail>(`/v1/routines/${id}/versions/${version}`)

  const restore = async (id: string, version: number) =>
    remember(await post<RoutineDetail>(`/v1/routines/${id}/versions/${version}/restore`))

  /** Al cerrar sesión: no dejar datos del usuario anterior. */
  function clear() {
    routines.value = []
    loaded.value = false
    details.value = {}
  }

  return {
    routines,
    loaded,
    details,
    active,
    load,
    loadDetail,
    create,
    createFromTemplate,
    save,
    duplicate,
    activate,
    remove,
    listVersions,
    getVersion,
    restore,
    clear,
  }
})
