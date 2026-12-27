import type { Session } from '@supabase/supabase-js'
import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { api, ApiError } from '@/lib/api'
import { authErrorMessage } from '@/lib/auth-errors'
import { clearCache, db, setLocalUser } from '@/lib/offline-db'
import { disablePush } from '@/lib/push'
import { readStoredSession, supabase } from '@/lib/supabase'
import { useAssistantStore } from './assistant'
import { useCatalogStore } from './catalog'
import { useGoalsStore } from './goals'
import { useProfileStore } from './profile'
import { useRemindersStore } from './reminders'
import { useRoutinesStore } from './routines'
import { useTrainingStore } from './training'

export const useAuthStore = defineStore('auth', () => {
  const session = ref<Session | null>(null)
  const ready = ref(false)
  /** true cuando el usuario llegó desde el link de "recuperar contraseña". */
  const recovering = ref(false)
  let initPromise: Promise<void> | null = null

  const user = computed(() => session.value?.user ?? null)
  const isAuthenticated = computed(() => !!session.value)

  // Los datos guardados en el dispositivo se separan por usuario.
  watch(session, (s) => setLocalUser(s?.user.id ?? null), { flush: 'sync' })

  /**
   * Sesión actual. Sin conexión y con el token vencido, Supabase no puede renovarlo y responde que
   * no hay sesión (tras varios segundos): en ese caso se usa la guardada, para poder entrenar.
   */
  async function currentSession(): Promise<Session | null> {
    if (!navigator.onLine) return readStoredSession()
    const timeout = new Promise<null>((resolve) => setTimeout(resolve, 5000, null))
    const result = await Promise.race([supabase.auth.getSession(), timeout])
    return result?.data.session ?? readStoredSession()
  }

  function init() {
    initPromise ??= (async () => {
      supabase.auth.onAuthStateChange((event, s) => {
        // Si no pudo renovar el token por falta de red, la sesión guardada sigue siendo válida.
        session.value = s ?? (event === 'SIGNED_OUT' ? null : readStoredSession())
        if (event === 'PASSWORD_RECOVERY') recovering.value = true
      })
      session.value = await currentSession()
      ready.value = true
    })()
    return initPromise
  }

  async function signOut() {
    const training = useTrainingStore()
    // Lo que no se pueda enviar queda en el dispositivo hasta que vuelva a ingresar.
    await training.sync()
    await leaveDevice()
  }

  /** Pide la contraseña de nuevo: un celular desbloqueado no alcanza para borrar la cuenta. */
  async function deleteAccount(password: string) {
    const { id, email } = user.value!
    const { error } = await supabase.auth.signInWithPassword({ email: email!, password })
    if (error) {
      const wrong = error.code === 'invalid_credentials'
      throw new ApiError(400, wrong ? 'La contraseña no es correcta.' : authErrorMessage(error))
    }
    await api<void>('/v1/account', { method: 'DELETE' })
    await db.sessions
      .where('userId')
      .equals(id)
      .delete()
      .catch(() => {})
    await leaveDevice()
  }

  async function leaveDevice() {
    const training = useTrainingStore()
    // Los avisos de esta cuenta no tienen que seguir llegando a este dispositivo.
    await Promise.race([
      disablePush().catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ])
    await clearCache()
    await supabase.auth.signOut()
    session.value = null
    useProfileStore().reset()
    useAssistantStore().clear()
    useCatalogStore().clear()
    useRoutinesStore().clear()
    useGoalsStore().clear()
    useRemindersStore().clear()
    training.clear()
  }

  return { session, user, ready, recovering, isAuthenticated, init, signOut, deleteAccount }
})
