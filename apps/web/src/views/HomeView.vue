<script setup lang="ts">
import type { SessionSummary } from '@pf/shared'
import {
  Bell,
  CalendarCheck,
  CalendarPlus,
  ChevronRight,
  Dumbbell,
  Sparkles,
  Utensils,
  WifiOff,
} from 'lucide-vue-next'
import { computed, onMounted, ref, watch } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import EmptyState from '@/components/EmptyState.vue'
import HomeGoals from '@/components/goals/HomeGoals.vue'
import InstallCard from '@/components/InstallCard.vue'
import PageHeader from '@/components/PageHeader.vue'
import WeekSummary from '@/components/progress/WeekSummary.vue'
import NextWorkout from '@/components/training/NextWorkout.vue'
import TrainingStatus from '@/components/training/TrainingStatus.vue'
import { useToday } from '@/composables/useToday'
import { ApiError } from '@/lib/api'
import { useProfileStore } from '@/stores/profile'
import { useRemindersStore } from '@/stores/reminders'
import { useRoutinesStore } from '@/stores/routines'
import { useTrainingStore } from '@/stores/training'

const profileStore = useProfileStore()
const routines = useRoutinesStore()
const training = useTrainingStore()
const reminders = useRemindersStore()
const today = useToday()
const sessions = ref<SessionSummary[] | null>(null)
const loading = ref(true)
const error = ref('')

const greeting = computed(() => {
  const h = new Date().getHours()
  const base = h < 12 ? 'Buen día' : h < 20 ? 'Buenas tardes' : 'Buenas noches'
  const name = profileStore.profile?.displayName
  return name ? `${base}, ${name}` : base
})

const routine = computed(() =>
  routines.active ? (routines.details[routines.active.id] ?? null) : null,
)

const loadHistory = async () => {
  sessions.value = await training.history()
}
async function load(force = false) {
  loading.value = true
  error.value = ''
  try {
    const history = loadHistory()
    history.catch(() => {}) // se informa abajo, junto con lo demás
    await Promise.all([profileStore.load(force), routines.load()])
    if (routines.active) {
      const { days } = await routines.loadDetail(routines.active.id)
      // Deja las últimas cargas y la técnica en el dispositivo para entrenar sin conexión.
      void training.prepareOffline(days)
    }
    await history
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'Algo salió mal.'
  } finally {
    loading.value = false
  }
}
onMounted(() => {
  void load()
  void reminders.loadNotifications().catch(() => {})
})
watch(
  () => training.pending.length,
  () => void loadHistory().catch(() => {}),
)
</script>

<template>
  <PageHeader :title="greeting" subtitle="Esto es lo que tenés para hoy.">
    <template #action>
      <RouterLink
        to="/notificaciones"
        class="relative -mr-2 flex size-12 shrink-0 items-center justify-center rounded-full hover:bg-stone-200 dark:hover:bg-stone-800"
        :aria-label="
          reminders.unread ? `Notificaciones, ${reminders.unread} sin leer` : 'Notificaciones'
        "
      >
        <Bell class="size-6" aria-hidden="true" />
        <span
          v-if="reminders.unread"
          class="absolute top-1 right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs font-bold text-white"
          aria-hidden="true"
        >
          {{ reminders.unread > 9 ? '9+' : reminders.unread }}
        </span>
      </RouterLink>
    </template>
  </PageHeader>

  <div
    v-if="error"
    class="mx-5 mb-4 flex items-center gap-3 rounded-2xl bg-amber-50 p-4 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
    role="alert"
  >
    <WifiOff class="size-5 shrink-0" aria-hidden="true" />
    <p class="flex-1 text-sm">{{ error }}</p>
    <BaseButton variant="ghost" @click="load(true)">Reintentar</BaseButton>
  </div>

  <TrainingStatus class="mx-5 mb-4" />
  <InstallCard class="mx-5 mb-4" />

  <section aria-labelledby="next-session" class="mb-6">
    <h2 id="next-session" class="sr-only">Tu rutina</h2>
    <NextWorkout
      v-if="routine && sessions"
      class="mx-5"
      :routine="routine"
      :sessions="sessions"
      :today="today"
    />
    <div
      v-else-if="loading"
      class="mx-5 h-44 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800"
    />
    <RouterLink
      v-else-if="routines.active"
      :to="`/rutinas/${routines.active.id}`"
      class="mx-5 flex items-center gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200 transition-colors hover:bg-stone-50 dark:bg-stone-900 dark:ring-stone-800 dark:hover:bg-stone-800"
    >
      <CalendarCheck
        class="size-8 shrink-0 text-brand-600 dark:text-brand-400"
        aria-hidden="true"
      />
      <div class="min-w-0 flex-1">
        <p class="text-sm text-stone-600 dark:text-stone-400">Estás siguiendo</p>
        <p class="font-semibold">{{ routines.active.name }}</p>
      </div>
      <ChevronRight class="size-5 shrink-0 text-stone-400" aria-hidden="true" />
    </RouterLink>
    <EmptyState
      v-else-if="routines.loaded"
      :icon="CalendarPlus"
      :title="routines.routines.length ? 'Elegí qué rutina seguir' : 'Todavía no tenés una rutina'"
      description="Empezá con una plantilla o armala a tu medida."
    >
      <RouterLink
        :to="routines.routines.length ? '/entrenar' : '/rutinas/nueva'"
        class="inline-flex min-h-12 items-center rounded-xl bg-brand-600 px-5 font-semibold text-white transition-colors hover:bg-brand-700"
      >
        {{ routines.routines.length ? 'Ver mis rutinas' : 'Crear rutina' }}
      </RouterLink>
    </EmptyState>
  </section>

  <WeekSummary
    v-if="sessions?.length"
    class="mx-5 mb-6"
    :sessions="sessions"
    :today="today"
    :goal="profileStore.profile?.daysPerWeek ?? null"
  />

  <HomeGoals class="mx-5 mb-6" :today="today" />

  <section class="mx-5 space-y-3">
    <RouterLink
      to="/comidas"
      class="flex items-center gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200 transition-colors hover:bg-stone-50 dark:bg-stone-900 dark:ring-stone-800 dark:hover:bg-stone-800"
    >
      <Utensils class="size-8 shrink-0 text-brand-600 dark:text-brand-400" aria-hidden="true" />
      <div>
        <p class="font-semibold">Comidas y agua</p>
        <p class="text-sm text-stone-500 dark:text-stone-400">Anotalas en unos segundos.</p>
      </div>
    </RouterLink>
    <RouterLink
      to="/ejercicios"
      class="flex items-center gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200 transition-colors hover:bg-stone-50 dark:bg-stone-900 dark:ring-stone-800 dark:hover:bg-stone-800"
    >
      <Dumbbell class="size-8 shrink-0 text-brand-600 dark:text-brand-400" aria-hidden="true" />
      <div>
        <p class="font-semibold">Explorá los ejercicios</p>
        <p class="text-sm text-stone-500 dark:text-stone-400">
          Cómo hacerlos bien y cuáles te convienen.
        </p>
      </div>
    </RouterLink>
    <RouterLink
      to="/asistente"
      class="flex items-center gap-4 rounded-2xl bg-brand-600 p-5 text-white shadow-sm transition-colors hover:bg-brand-700"
    >
      <Sparkles class="size-8 shrink-0" aria-hidden="true" />
      <div>
        <p class="font-semibold">Preguntale al asistente</p>
        <p class="text-sm text-brand-100">Ejercicios, técnica, recuperación y más.</p>
      </div>
    </RouterLink>
  </section>
</template>
