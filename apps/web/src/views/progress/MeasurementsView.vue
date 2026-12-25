<script setup lang="ts">
import { MEASUREMENTS, type Measurement, type MeasurementKey } from '@pf/shared'
import { Pencil, Plus, Ruler, Trash2 } from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import ChipButton from '@/components/ChipButton.vue'
import EmptyState from '@/components/EmptyState.vue'
import ErrorRetry from '@/components/ErrorRetry.vue'
import HealthConsent from '@/components/profile/HealthConsent.vue'
import MeasurementSheet from '@/components/progress/MeasurementSheet.vue'
import TrendChart from '@/components/progress/TrendChart.vue'
import SubPageHeader from '@/components/SubPageHeader.vue'
import { useToday } from '@/composables/useToday'
import { api, ApiError, cachedGet } from '@/lib/api'
import { formatDay, formatNumber } from '@/lib/format'
import { useProfileStore } from '@/stores/profile'

const profile = useProfileStore()
const today = useToday()
/** De la más nueva a la más vieja. */
const measurements = ref<Measurement[] | null>(null)
const error = ref('')
const actionError = ref('')
const busy = ref(false)
const editing = ref<string | null>(null)

async function load() {
  error.value = ''
  try {
    await profile.load()
    const res = await cachedGet<{ measurements: Measurement[] }>('/v1/measurements')
    measurements.value = res.measurements
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'No pudimos cargar tus medidas.'
  }
}
onMounted(load)

async function run(action: () => Promise<unknown>) {
  if (busy.value) return
  busy.value = true
  actionError.value = ''
  try {
    await action()
  } catch (e) {
    actionError.value = e instanceof ApiError ? e.message : 'Algo salió mal. Probá de nuevo.'
  } finally {
    busy.value = false
  }
}
/** El último peso también es el del perfil. */
async function refresh() {
  await Promise.all([load(), profile.load(true).catch(() => {})])
}
async function onSaved() {
  editing.value = null
  await refresh()
}
function remove(date: string) {
  if (!window.confirm(`¿Borrar las medidas del ${longDay(date)}?`)) return
  void run(async () => {
    await api<void>(`/v1/measurements/${date}`, { method: 'DELETE' })
    await refresh()
  })
}

const longDay = (day: string) => formatDay(day, { day: 'numeric', month: 'long', year: 'numeric' })
const available = computed(() =>
  MEASUREMENTS.filter(({ key }) => measurements.value?.some((m) => m[key] !== null)),
)
const chosen = ref<MeasurementKey>('weightKg')
const shown = computed(
  () => available.value.find((m) => m.key === chosen.value) ?? available.value[0],
)
const points = computed(() => {
  const key = shown.value?.key
  if (!key) return []
  return (measurements.value ?? [])
    .flatMap((m) => {
      const value = m[key]
      if (value === null) return []
      return [{ x: Date.parse(m.date), value, tick: formatDay(m.date), label: longDay(m.date) }]
    })
    .reverse()
})
const describe = (m: Measurement) =>
  MEASUREMENTS.filter(({ key }) => m[key] !== null)
    .map(({ key, label, unit }) => `${label} ${formatNumber(m[key]!)} ${unit}`)
    .join(' · ')
</script>

<template>
  <SubPageHeader
    title="Peso y medidas"
    subtitle="Son opcionales y solo los ves vos."
    back="/progreso"
  />
  <div class="flex flex-col gap-4 px-5 pb-8">
    <ErrorRetry v-if="error && !measurements" :message="error" @retry="load" />
    <div
      v-else-if="!measurements"
      class="h-52 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800"
    />
    <HealthConsent
      v-else-if="!profile.hasHealthConsent"
      :busy="busy"
      @accept="run(profile.giveHealthConsent)"
    />
    <template v-else>
      <BaseButton block @click="editing = today">
        <Plus class="size-5" aria-hidden="true" /> Registrar medidas
      </BaseButton>

      <EmptyState
        v-if="!measurements.length"
        class="mx-0!"
        :icon="Ruler"
        title="Todavía no registraste nada"
        description="Con dos registros o más vas a ver cómo cambian."
      />
      <template v-else>
        <section
          v-if="shown"
          aria-label="Evolución"
          class="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900"
        >
          <div
            v-if="available.length > 1"
            role="radiogroup"
            aria-label="Medida"
            class="mb-4 flex flex-wrap gap-2"
          >
            <ChipButton
              v-for="m in available"
              :key="m.key"
              :selected="shown.key === m.key"
              @click="chosen = m.key"
            >
              {{ m.label }}
            </ChipButton>
          </div>
          <TrendChart
            :key="shown.key"
            kind="line"
            :label="shown.label"
            :points="points"
            :format="(n) => `${formatNumber(n)} ${shown!.unit}`"
          />
        </section>

        <section aria-labelledby="log-title">
          <h2 id="log-title" class="mb-1 font-semibold">Registros</h2>
          <ul class="divide-y divide-stone-200 dark:divide-stone-800">
            <li v-for="m in measurements" :key="m.date" class="flex items-center py-2">
              <div class="min-w-0 flex-1">
                <p class="font-medium">{{ longDay(m.date) }}</p>
                <p class="text-sm text-stone-600 dark:text-stone-400">{{ describe(m) }}</p>
              </div>
              <button
                type="button"
                class="flex size-12 shrink-0 items-center justify-center rounded-xl text-stone-600 dark:text-stone-400"
                :aria-label="`Editar las medidas del ${longDay(m.date)}`"
                @click="editing = m.date"
              >
                <Pencil class="size-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                class="flex size-12 shrink-0 items-center justify-center rounded-xl text-stone-600 hover:text-red-600 dark:text-stone-400"
                :aria-label="`Borrar las medidas del ${longDay(m.date)}`"
                :disabled="busy"
                @click="remove(m.date)"
              >
                <Trash2 class="size-5" aria-hidden="true" />
              </button>
            </li>
          </ul>
        </section>
      </template>
    </template>
    <p
      v-if="actionError"
      class="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
      role="alert"
    >
      {{ actionError }}
    </p>
  </div>

  <MeasurementSheet
    v-if="editing && measurements"
    :date="editing"
    :today="today"
    :existing="measurements"
    @close="editing = null"
    @saved="onSaved"
  />
</template>
