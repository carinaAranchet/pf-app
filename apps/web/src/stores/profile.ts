import { TERMS_VERSION } from '@pf/shared'
import type {
  CreateRestrictionInput,
  Equipment,
  MeResponse,
  Profile,
  Restriction,
  UpdateProfileInput,
} from '@pf/shared'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api, cachedGet } from '@/lib/api'

/** Perfil, equipamiento y restricciones del usuario, cacheados en memoria. */
export const useProfileStore = defineStore('profile', () => {
  const me = ref<MeResponse | null>(null)
  const loading = ref(false)
  let pending: Promise<MeResponse> | null = null

  const profile = computed(() => me.value?.profile ?? null)
  const equipment = computed(() => me.value?.equipment ?? [])
  const restrictions = computed(() => me.value?.restrictions ?? [])
  const hasHealthConsent = computed(() => !!me.value?.profile.healthDataConsentAt)
  /** `undefined`: copia guardada por una versión anterior de la app, no se sabe si aceptó. */
  const needsTerms = computed(() => {
    const accepted = me.value?.profile.termsVersion
    return accepted !== undefined && accepted !== TERMS_VERSION
  })
  const needsOnboarding = computed(() => !!me.value && !me.value.profile.onboardingCompletedAt)

  async function load(force = false): Promise<MeResponse> {
    if (me.value && !force) return me.value
    pending ??= (async () => {
      loading.value = true
      try {
        me.value = await cachedGet<MeResponse>('/v1/me')
        return me.value
      } finally {
        loading.value = false
        pending = null
      }
    })()
    return pending
  }

  function setProfile(p: Profile) {
    if (me.value) me.value = { ...me.value, profile: p }
  }

  async function updateProfile(patch: UpdateProfileInput) {
    setProfile(await api<Profile>('/v1/profile', { method: 'PATCH', body: JSON.stringify(patch) }))
  }

  async function setEquipment(list: Equipment[]) {
    const res = await api<{ equipment: Equipment[] }>('/v1/profile/equipment', {
      method: 'PUT',
      body: JSON.stringify({ equipment: list }),
    })
    if (me.value) me.value = { ...me.value, equipment: res.equipment }
  }

  async function completeOnboarding() {
    setProfile(await api<Profile>('/v1/profile/onboarding-complete', { method: 'POST' }))
  }

  async function acceptTerms() {
    const body = JSON.stringify({ version: TERMS_VERSION })
    setProfile(await api<Profile>('/v1/profile/terms', { method: 'POST', body }))
  }

  async function giveHealthConsent() {
    setProfile(await api<Profile>('/v1/profile/health-consent', { method: 'POST' }))
  }

  /** Revoca el consentimiento: el backend borra todas las restricciones. */
  async function revokeHealthConsent() {
    const p = await api<Profile>('/v1/profile/health-consent', { method: 'DELETE' })
    if (me.value) me.value = { ...me.value, profile: p, restrictions: [] }
  }

  async function addRestriction(input: CreateRestrictionInput) {
    const r = await api<Restriction>('/v1/restrictions', {
      method: 'POST',
      body: JSON.stringify(input),
    })
    if (me.value) me.value = { ...me.value, restrictions: [...me.value.restrictions, r] }
    return r
  }

  async function removeRestriction(id: string) {
    await api<null>(`/v1/restrictions/${id}`, { method: 'DELETE' })
    if (me.value) {
      me.value = { ...me.value, restrictions: me.value.restrictions.filter((r) => r.id !== id) }
    }
  }

  function reset() {
    me.value = null
  }

  return {
    me,
    loading,
    profile,
    equipment,
    restrictions,
    hasHealthConsent,
    needsOnboarding,
    needsTerms,
    load,
    updateProfile,
    setEquipment,
    completeOnboarding,
    acceptTerms,
    giveHealthConsent,
    revokeHealthConsent,
    addRestriction,
    removeRestriction,
    reset,
  }
})
