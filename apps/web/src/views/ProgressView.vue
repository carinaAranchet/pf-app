<script setup lang="ts">
import { adherence, weeklyActivity, type SessionSummary, type TrainedExercise } from '@pf/shared'
import { ChartLine, ChevronRight, Ruler, Target } from 'lucide-vue-next'
import { computed, onMounted, ref, watch } from 'vue'
import EmptyState from '@/components/EmptyState.vue'
import ErrorRetry from '@/components/ErrorRetry.vue'
import PageHeader from '@/components/PageHeader.vue'
import LoadProgress from '@/components/progress/LoadProgress.vue'
import TrendChart from '@/components/progress/TrendChart.vue'
import TrainingStatus from '@/components/training/TrainingStatus.vue'
import { useToday } from '@/composables/useToday'
import { ApiError, cachedGet } from '@/lib/api'
import { formatDay, localDay } from '@/lib/format'
import { useProfileStore } from '@/stores/profile'
import { useTrainingStore } from '@/stores/training'

const WEEKS = 12

const profile = useProfileStore()
const training = useTrainingStore()
const today = useToday()
const sessions = ref<SessionSummary[] | null>(null)
const exercises = ref<TrainedExercise[]>([])
const error = ref('')

async function load() {
  error.value = ''
  try {
    const [history, trained] = await Promise.all([
      training.history(),
      cachedGet<{ exercises: TrainedExercise[] }>('/v1/progress/exercises'),
      profile.load(),
    ])
    sessions.value = history
    exercises.value = trained.exercises
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'No pudimos cargar tu progreso.'
  }
}
onMounted(load)
// Al enviarse un entrenamiento pendiente, sus cargas ya se pueden mostrar.
watch(() => training.pending.length, load)

const goal = computed(() => profile.profile?.daysPerWeek ?? null)
const weeks = computed(() =>
  weeklyActivity(
    (sessions.value ?? []).map((s) => localDay(s.startedAt)),
    today.value,
    WEEKS,
  ),
)
const percent = computed(() => (goal.value ? adherence(weeks.value, goal.value) : null))
const completeWeeks = computed(() => weeks.value.filter((w) => w.complete).length)
const formatDays = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`
const points = computed(() =>
  weeks.value.map((w, i) => ({
    x: i,
    value: w.days,
    tick: i === weeks.value.length - 1 ? 'Esta sem.' : formatDay(w.start),
    label:
      i === weeks.value.length - 1
        ? 'esta semana'
        : `semana del ${formatDay(w.start, { day: 'numeric', month: 'long' })}`,
  })),
)
</script>

<template>
  <PageHeader title="Progreso" subtitle="Tu evolución, semana a semana." />
  <div class="flex flex-col gap-4 pb-6">
    <TrainingStatus class="mx-5" />
    <ErrorRetry v-if="error && !sessions" :message="error" @retry="load" />
    <div
      v-for="i in !sessions && !error ? 2 : 0"
      :key="i"
      class="mx-5 h-64 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800"
    />

    <template v-if="sessions">
      <EmptyState
        v-if="!weeks.length"
        :icon="ChartLine"
        title="Todavía no hay datos"
        description="Cuando registres tu primer entrenamiento vas a ver acá tu frecuencia y tus cargas."
      />
      <section
        v-else
        aria-labelledby="frequency-title"
        class="mx-5 rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900"
      >
        <h2 id="frequency-title" class="mb-2 font-semibold">Frecuencia</h2>
        <p v-if="percent !== null" class="mb-4 text-stone-700 dark:text-stone-300">
          Cumpliste el <strong class="text-stone-900 dark:text-white">{{ percent }} %</strong> de tu
          meta de {{ formatDays(goal!) }} por semana{{
            completeWeeks === 1 ? '.' : `, en ${completeWeeks} semanas.`
          }}
        </p>
        <p v-else-if="goal" class="mb-4 text-stone-700 dark:text-stone-300">
          Cuando termines tu primera semana completa vas a ver cuánto cumpliste de tu meta.
        </p>
        <RouterLink
          v-else
          to="/perfil/entrenamiento"
          class="mb-2 flex min-h-12 items-center font-medium text-brand-700 dark:text-brand-300"
        >
          Elegí cuántos días querés entrenar
        </RouterLink>
        <TrendChart
          kind="bar"
          label="Días entrenados"
          x-label="Semana"
          :points="points"
          :format="formatDays"
          :reference="goal ? { value: goal, label: `Meta ${goal}` } : null"
        />
      </section>

      <section
        v-if="exercises.length"
        aria-labelledby="load-title"
        class="mx-5 rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900"
      >
        <h2 id="load-title" class="mb-3 font-semibold">Cargas</h2>
        <LoadProgress :key="exercises.map((e) => e.lastDate).join()" :exercises="exercises" />
      </section>

      <RouterLink
        to="/objetivos"
        class="mx-5 flex items-center gap-4 rounded-2xl bg-white p-5 shadow-sm transition-colors hover:bg-stone-50 dark:bg-stone-900 dark:hover:bg-stone-800"
      >
        <Target class="size-7 shrink-0 text-brand-600 dark:text-brand-400" aria-hidden="true" />
        <span class="flex-1">
          <span class="block font-semibold">Objetivos</span>
          <span class="block text-sm text-stone-600 dark:text-stone-400">
            Hábitos y metas, con su avance.
          </span>
        </span>
        <ChevronRight class="size-5 text-stone-400" aria-hidden="true" />
      </RouterLink>
      <RouterLink
        to="/progreso/medidas"
        class="mx-5 flex items-center gap-4 rounded-2xl bg-white p-5 shadow-sm transition-colors hover:bg-stone-50 dark:bg-stone-900 dark:hover:bg-stone-800"
      >
        <Ruler class="size-7 shrink-0 text-brand-600 dark:text-brand-400" aria-hidden="true" />
        <span class="flex-1">
          <span class="block font-semibold">Peso y medidas</span>
          <span class="block text-sm text-stone-600 dark:text-stone-400">
            Opcional. Registralas cuando quieras.
          </span>
        </span>
        <ChevronRight class="size-5 text-stone-400" aria-hidden="true" />
      </RouterLink>
    </template>
  </div>
</template>
