import type { Session } from '@supabase/supabase-js'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { supabase } from '@/lib/supabase'
import { useCatalogStore } from './catalog'
import { useProfileStore } from './profile'
import { useRoutinesStore } from './routines'

export const useAuthStore = defineStore('auth', () => {
  const session = ref<Session | null>(null)
  const ready = ref(false)
  /** true cuando el usuario llegó desde el link de "recuperar contraseña". */
  const recovering = ref(false)
  let initPromise: Promise<void> | null = null

  const user = computed(() => session.value?.user ?? null)
  const isAuthenticated = computed(() => !!session.value)

  function init() {
    initPromise ??= (async () => {
      supabase.auth.onAuthStateChange((event, s) => {
        session.value = s
        if (event === 'PASSWORD_RECOVERY') recovering.value = true
      })
      const { data } = await supabase.auth.getSession()
      session.value = data.session
      ready.value = true
    })()
    return initPromise
  }

  async function signOut() {
    await supabase.auth.signOut()
    session.value = null
    useProfileStore().reset()
    useCatalogStore().clear()
    useRoutinesStore().clear()
  }

  return { session, user, ready, recovering, isAuthenticated, init, signOut }
})
