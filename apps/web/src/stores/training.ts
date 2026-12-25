import type {
  ExerciseDetail,
  ExerciseSummary,
  LastPerformance,
  PerformedSet,
  RoutineDay,
  RoutineDetail,
  SessionSummary,
} from '@pf/shared'
import { defineStore } from 'pinia'
import { computed, ref, toRaw } from 'vue'
import { api, ApiError, cachedGet } from '@/lib/api'
import { db, localUser, readCache } from '@/lib/offline-db'
import * as workout from '@/lib/workout'
import type { LocalExercise, LocalSession } from '@/lib/workout'
import { useCatalogStore } from './catalog'
import { useRoutinesStore } from './routines'

/** Las sesiones ya enviadas se conservan un tiempo para ver el resumen y comparar sin conexión. */
const KEEP_SYNCED_MS = 60 * 24 * 60 * 60 * 1000

const SESSIONS = '/v1/sessions'
const LAST_PERFORMANCE = '/v1/sessions/last-performance'

/** Copia plana: IndexedDB no acepta los proxies reactivos de Vue. */
const plain = <T>(value: T): T => JSON.parse(JSON.stringify(toRaw(value))) as T

/**
 * Sesión de entrenamiento. Todo se guarda primero en el dispositivo y se envía al terminar,
 * así funciona igual con o sin conexión.
 */
export const useTrainingStore = defineStore('training', () => {
  const active = ref<LocalSession | null>(null)
  const pending = ref<LocalSession[]>([])
  const lastPerformance = ref<Record<string, LastPerformance>>({})
  const saveError = ref(false)
  const syncing = ref(false)

  const current = computed<LocalExercise | null>(
    () => active.value?.exercises[active.value.current] ?? null,
  )

  let loadedFor: string | null = null
  /** Recupera del dispositivo la sesión en curso y las pendientes. */
  async function init() {
    const userId = localUser()
    if (!userId || loadedFor === userId) return
    const mine = (status: LocalSession['status']) =>
      db.sessions.where('[userId+status]').equals([userId, status]).toArray()
    active.value = (await mine('active'))[0] ?? null
    pending.value = await mine('pending')
    loadedFor = userId
    const old = (await mine('synced')).filter((s) => s.startedAt < Date.now() - KEEP_SYNCED_MS)
    await db.sessions.bulkDelete(old.map((s) => s.id))
  }

  // Las escrituras van en fila: la última siempre es la que queda.
  let writes: Promise<unknown> = Promise.resolve()
  function persist(session: LocalSession) {
    const copy = plain(session)
    const write = writes.then(() => db.sessions.put(copy))
    writes = write.catch(() => {})
    return write.then(
      () => {
        saveError.value = false
      },
      () => {
        saveError.value = true
      },
    )
  }

  /** Aplica un cambio a la sesión en curso y lo guarda en el dispositivo. */
  function update(change: (s: LocalSession) => void) {
    if (!active.value) return
    change(active.value)
    void persist(active.value)
  }

  async function loadLastPerformance() {
    const res = await cachedGet<{ exercises: LastPerformance[] }>(LAST_PERFORMANCE)
    lastPerformance.value = Object.fromEntries(res.exercises.map((e) => [e.exerciseId, e]))
  }

  const loadSessions = async () =>
    (await cachedGet<{ sessions: SessionSummary[] }>(SESSIONS)).sessions

  /** Descarga lo necesario para entrenar sin conexión. Si algo falla, se reintenta otro día. */
  async function prepareOffline(routineId?: string) {
    const [routine] = await Promise.allSettled([
      routineId ? useRoutinesStore().loadDetail(routineId) : null,
      loadLastPerformance(),
      loadSessions(),
      useCatalogStore().load(),
    ])
    if (routine.status === 'fulfilled' && routine.value) await downloadTechnique(routine.value.days)
  }

  async function start(routine: RoutineDetail, day: RoutineDay) {
    await init()
    const userId = localUser()
    if (active.value || !userId) return
    active.value = workout.createSession(userId, plain(routine), plain(day), Date.now())
    await persist(active.value)
    void prepareOffline()
    void downloadTechnique([day])
  }

  /**
   * Técnica de los ejercicios de esos días y de sus alternativas, por si hay que sustituir sin
   * conexión. Solo pide lo que falta en el dispositivo, de a uno para no saturar la red.
   */
  async function downloadTechnique(days: RoutineDay[]) {
    const catalog = useCatalogStore()
    const get = async (slug: string) =>
      (await readCache<ExerciseDetail>(`/v1/exercises/${slug}`)) ?? (await catalog.loadDetail(slug))
    const planned = new Set(days.flatMap((d) => d.items.map((i) => i.exercise.slug)))
    const alternatives = new Set<string>()
    try {
      for (const slug of planned) {
        for (const a of (await get(slug)).alternatives) alternatives.add(a.slug)
      }
      for (const slug of alternatives) await get(slug)
    } catch {
      // Se corta la descarga; sigue la próxima vez que abra la app con conexión.
    }
  }

  const logSet = (set: PerformedSet) => update((s) => workout.addSet(s, set, Date.now()))
  const removeSet = (id: string) =>
    update((s) => {
      const e = s.exercises[s.current]!
      e.sets = e.sets.filter((x) => x.id !== id)
    })
  const patchExercise = (values: Partial<Pick<LocalExercise, 'rpe' | 'pain' | 'painZone'>>) =>
    update((s) => Object.assign(s.exercises[s.current]!, values))
  const goTo = (index: number) =>
    update((s) => {
      s.current = Math.min(s.exercises.length - 1, Math.max(0, index))
    })
  const substitute = (e: ExerciseSummary) => update((s) => workout.substitute(s, plain(e)))
  const pause = () => update((s) => workout.pause(s, Date.now()))
  const resume = () => update((s) => workout.resume(s, Date.now()))
  const setRest = (endsAt: number | null) =>
    update((s) => {
      s.restEndsAt = endsAt
    })

  async function finish(fatigue: number | null): Promise<string | null> {
    const session = active.value
    if (!session) return null
    const finished = plain(session)
    workout.finish(finished, fatigue, Date.now())
    await persist(finished)
    if (saveError.value) return null
    pending.value = [...pending.value, finished]
    active.value = null
    void sync()
    return finished.id
  }

  async function discard() {
    const id = active.value?.id
    if (!id) return
    await writes
    await db.sessions.delete(id)
    active.value = null
  }

  /** Envía las sesiones terminadas. Es seguro repetirlo: el servidor las identifica por su id. */
  let running: Promise<void> | null = null
  let requested = false
  function sync(): Promise<void> {
    requested = true
    running ??= (async () => {
      // Si se pide otra vez mientras envía (terminó otra sesión), da una vuelta más.
      while (requested) {
        requested = false
        await doSync()
      }
    })().finally(() => {
      running = null
      syncing.value = false
    })
    return running
  }

  async function doSync() {
    try {
      await init()
    } catch {
      return // sin IndexedDB no hay nada para enviar
    }
    const userId = localUser()
    if (pending.value.length === 0 || !navigator.onLine) return
    syncing.value = true
    let sent = false
    for (const session of [...pending.value]) {
      // Si cambió de cuenta mientras se enviaba, no mezclar datos.
      if (localUser() !== userId) return
      try {
        await api<void>(`${SESSIONS}/${session.id}`, {
          method: 'PUT',
          body: JSON.stringify(workout.toSaveInput(session)),
        })
        await persist({ ...session, status: 'synced', syncError: null })
        pending.value = pending.value.filter((s) => s.id !== session.id)
        sent = true
      } catch (e) {
        const status = e instanceof ApiError ? e.status : 0
        // Solo un rechazo de los datos es propio de esta sesión; con lo demás se reintenta luego.
        if (status !== 400 && status !== 404) break
        const rejected = { ...session, syncError: (e as ApiError).message }
        await persist(rejected)
        pending.value = pending.value.map((s) => (s.id === session.id ? rejected : s))
      }
    }
    if (sent) await Promise.allSettled([loadLastPerformance(), loadSessions()])
  }

  const getLocal = async (id: string) => {
    const session = await db.sessions.get(id)
    return session?.userId === localUser() ? session : undefined
  }

  /** Sesiones del servidor más las de este dispositivo, sin repetir. */
  async function history(): Promise<SessionSummary[]> {
    const userId = localUser() ?? ''
    const local = (await db.sessions.where({ userId }).toArray()).filter(
      (s) => s.status !== 'active',
    )
    const remote = await loadSessions().catch(() => [])
    const ids = new Set(remote.map((s) => s.id))
    return [...remote, ...local.filter((s) => !ids.has(s.id)).map(workout.summarize)]
  }

  /** Al cerrar sesión se limpia la memoria; lo pendiente queda en el dispositivo. */
  function clear() {
    active.value = null
    pending.value = []
    lastPerformance.value = {}
    loadedFor = null
  }

  return {
    active,
    pending,
    current,
    lastPerformance,
    saveError,
    syncing,
    init,
    prepareOffline,
    loadLastPerformance,
    start,
    logSet,
    removeSet,
    patchExercise,
    goTo,
    substitute,
    pause,
    resume,
    setRest,
    finish,
    discard,
    sync,
    getLocal,
    history,
    clear,
  }
})
