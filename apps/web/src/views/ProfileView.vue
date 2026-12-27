<script setup lang="ts">
import { EQUIPMENT_LABELS, TRAINING_GOAL_LABELS } from '@pf/shared'
import {
  AlarmClock,
  ChevronRight,
  Dumbbell,
  HeartPulse,
  ShieldCheck,
  LogOut,
  Monitor,
  Moon,
  Smartphone,
  Sun,
  Target,
  UserRound,
} from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import BaseButton from '@/components/BaseButton.vue'
import PageHeader from '@/components/PageHeader.vue'
import { useTheme, type Theme } from '@/composables/useTheme'
import { isInstalled } from '@/lib/install'
import { useAuthStore } from '@/stores/auth'
import { useProfileStore } from '@/stores/profile'

const auth = useAuthStore()
const profileStore = useProfileStore()
const router = useRouter()
const { theme } = useTheme()
const signingOut = ref(false)

onMounted(() => profileStore.load().catch(() => {}))

const themes: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: 'system', label: 'Sistema', icon: Monitor },
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Oscuro', icon: Moon },
]

const sections = computed(() => {
  const p = profileStore.profile
  const eq = profileStore.equipment
  const r = profileStore.restrictions
  const training = [
    p?.trainingGoal ? TRAINING_GOAL_LABELS[p.trainingGoal].label : null,
    p?.daysPerWeek ? `${p.daysPerWeek} días/sem.` : null,
    p?.sessionMinutes ? `${p.sessionMinutes} min` : null,
  ].filter(Boolean)
  return [
    {
      to: '/perfil/datos',
      icon: UserRound,
      label: 'Datos personales',
      summary: p?.displayName ?? 'Nombre, edad, altura y peso',
    },
    {
      to: '/perfil/entrenamiento',
      icon: Target,
      label: 'Objetivo y disponibilidad',
      summary: training.length ? training.join(' · ') : 'Sin completar',
    },
    {
      to: '/perfil/equipamiento',
      icon: Dumbbell,
      label: 'Equipamiento',
      summary: eq.length
        ? eq.length <= 2
          ? eq.map((e) => EQUIPMENT_LABELS[e]).join(', ')
          : `${eq.length} elementos`
        : 'Sin equipamiento',
    },
    {
      to: '/perfil/salud',
      icon: HeartPulse,
      label: 'Lesiones y restricciones',
      summary: !profileStore.hasHealthConsent
        ? 'Sin configurar'
        : r.length
          ? `${r.length} ${r.length === 1 ? 'restricción' : 'restricciones'}`
          : 'Ninguna',
    },
    {
      to: '/recordatorios',
      icon: AlarmClock,
      label: 'Recordatorios',
      summary: 'Avisos, silencio y descanso',
    },
    {
      to: '/perfil/cuenta',
      icon: ShieldCheck,
      label: 'Cuenta y privacidad',
      summary: 'Tus datos, términos y borrar la cuenta',
    },
    ...(isInstalled()
      ? []
      : [
          {
            to: '/instalar',
            icon: Smartphone,
            label: 'Instalar en iPhone',
            summary: 'Cómo agregarla a tu pantalla de inicio',
          },
        ]),
  ]
})

async function signOut() {
  signingOut.value = true
  await auth.signOut()
  await router.replace('/ingresar')
}
</script>

<template>
  <PageHeader title="Perfil" :subtitle="auth.user?.email ?? ''" />

  <nav aria-label="Secciones del perfil" class="mx-5 mb-6">
    <ul
      class="divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white shadow-sm dark:divide-stone-800 dark:bg-stone-900"
    >
      <li v-for="s in sections" :key="s.to">
        <RouterLink
          :to="s.to"
          class="flex min-h-16 items-center gap-4 px-4 py-3 hover:bg-stone-50 dark:hover:bg-stone-800"
        >
          <component
            :is="s.icon"
            class="size-6 shrink-0 text-brand-600 dark:text-brand-400"
            aria-hidden="true"
          />
          <span class="flex-1">
            <span class="block font-medium">{{ s.label }}</span>
            <span class="block text-sm text-stone-500 dark:text-stone-400">{{ s.summary }}</span>
          </span>
          <ChevronRight class="size-5 text-stone-400" aria-hidden="true" />
        </RouterLink>
      </li>
    </ul>
  </nav>

  <section class="mx-5 mb-6 rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900">
    <h2 id="theme-label" class="mb-3 font-semibold">Apariencia</h2>
    <div role="radiogroup" aria-labelledby="theme-label" class="grid grid-cols-3 gap-2">
      <button
        v-for="t in themes"
        :key="t.value"
        type="button"
        role="radio"
        :aria-checked="theme === t.value"
        class="flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border text-sm font-medium transition-colors"
        :class="
          theme === t.value
            ? 'border-brand-600 bg-brand-50 text-brand-800 dark:border-brand-400 dark:bg-brand-950 dark:text-brand-200'
            : 'border-stone-200 text-stone-600 dark:border-stone-700 dark:text-stone-300'
        "
        @click="theme = t.value"
      >
        <component :is="t.icon" class="size-5" aria-hidden="true" />
        {{ t.label }}
      </button>
    </div>
  </section>

  <div class="mx-5">
    <BaseButton variant="secondary" block :loading="signingOut" @click="signOut">
      <LogOut class="size-5" aria-hidden="true" /> Cerrar sesión
    </BaseButton>
  </div>
</template>
