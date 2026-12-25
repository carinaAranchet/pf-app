<script setup lang="ts">
import { formatSeconds, loadTrend, type ExerciseLog, type TrainedExercise } from '@pf/shared'
import { computed, ref, watch } from 'vue'
import ErrorRetry from '@/components/ErrorRetry.vue'
import TrendChart from '@/components/progress/TrendChart.vue'
import { ApiError, cachedGet } from '@/lib/api'
import { formatDay, formatKg, formatNumber, localDay } from '@/lib/format'
import { formatSet } from '@/lib/workout'

/** Evolución de la carga de un ejercicio (RF-075). */
const props = defineProps<{ exercises: TrainedExercise[] }>()
const selected = ref(props.exercises[0]!.id)
const logs = ref<ExerciseLog[] | null>(null)
const error = ref('')

async function load() {
  const id = selected.value
  error.value = ''
  try {
    const path = `/v1/exercises/${id}/history?full=1`
    const { history } = await cachedGet<{ history: ExerciseLog[] }>(path)
    // Si eligió otro mientras cargaba, esta respuesta ya no corresponde.
    if (id === selected.value) logs.value = history
  } catch (e) {
    if (id !== selected.value) return
    logs.value = null
    error.value = e instanceof ApiError ? e.message : 'No pudimos cargar el ejercicio.'
  }
}
watch(
  selected,
  () => {
    logs.value = null
    void load()
  },
  { immediate: true },
)

const trend = computed(() => loadTrend(logs.value ?? []))
const labels = { weight: 'Peso máximo', reps: 'Más repeticiones', time: 'Mejor tiempo' }
const formats = {
  weight: (n: number) => `${formatNumber(n)} kg`,
  reps: (n: number) => `${n} reps`,
  time: formatSeconds,
}
const points = computed(() =>
  trend.value.points.map((p) => {
    const day = localDay(p.date)
    const detail =
      trend.value.metric === 'weight'
        ? `${formatSet(p.best)} · volumen ${formatKg(p.volumeKg)}`
        : undefined
    return {
      x: Date.parse(p.date),
      value: p.value,
      tick: formatDay(day),
      label: formatDay(day, { day: 'numeric', month: 'long' }),
      detail,
    }
  }),
)
const change = computed(() => {
  const [first, last] = [points.value[0], points.value.at(-1)]
  if (!first || !last || first === last) return ''
  const diff = last.value - first.value
  if (diff === 0) return `Igual que el ${first.label}.`
  return `${formats[trend.value.metric](Math.abs(diff))} ${diff > 0 ? 'más' : 'menos'} que el ${first.label}.`
})
</script>

<template>
  <label class="mb-4 block">
    <span class="sr-only">Ejercicio</span>
    <select
      v-model="selected"
      class="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-3 text-base focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-stone-700 dark:bg-stone-900"
    >
      <option v-for="e in exercises" :key="e.id" :value="e.id">{{ e.name }}</option>
    </select>
  </label>
  <ErrorRetry v-if="error" :message="error" @retry="load" />
  <div v-else-if="!logs" class="h-52 animate-pulse rounded-xl bg-stone-200 dark:bg-stone-800" />
  <template v-else>
    <p class="text-sm font-medium text-stone-600 dark:text-stone-400">
      {{ labels[trend.metric] }} por entrenamiento
    </p>
    <TrendChart
      v-if="points.length"
      :key="selected"
      kind="line"
      :label="labels[trend.metric]"
      :points="points"
      :format="formats[trend.metric]"
    />
    <p v-if="change" class="text-sm text-stone-700 dark:text-stone-300">{{ change }}</p>
    <p v-else class="text-sm text-stone-600 dark:text-stone-400">
      Registralo otra vez para ver cómo cambia.
    </p>
  </template>
</template>
