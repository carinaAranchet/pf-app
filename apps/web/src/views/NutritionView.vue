<script setup lang="ts">
import {
  addDays,
  MEAL_TYPE_LABELS,
  MEAL_TYPES,
  type Meal,
  type NutritionDay,
  type NutritionDaySummary,
} from '@pf/shared'
import { ChevronLeft, ChevronRight, Pencil, Plus, Utensils } from 'lucide-vue-next'
import { computed, onMounted, ref, watch } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import EmptyState from '@/components/EmptyState.vue'
import ErrorRetry from '@/components/ErrorRetry.vue'
import MealSheet from '@/components/nutrition/MealSheet.vue'
import WaterCard from '@/components/nutrition/WaterCard.vue'
import SubPageHeader from '@/components/SubPageHeader.vue'
import { useToday } from '@/composables/useToday'
import { ApiError, cachedGet } from '@/lib/api'
import { formatDay, formatNumber } from '@/lib/format'

const today = useToday()
const date = ref(today.value)
const day = ref<NutritionDay | null>(null)
const days = ref<NutritionDaySummary[]>([])
const error = ref('')
/** Comida abierta: null si es nueva. */
const editing = ref<{ meal: Meal | null } | null>(null)

// Si la app quedó abierta de un día al otro, sigue mostrando "hoy".
watch(today, (now, before) => {
  if (date.value === before) date.value = now
})

async function loadDay() {
  const requested = date.value
  error.value = ''
  try {
    const res = await cachedGet<NutritionDay>(`/v1/nutrition/${requested}`)
    if (requested === date.value) day.value = res
  } catch (e) {
    if (requested !== date.value) return
    error.value = e instanceof ApiError ? e.message : 'No pudimos cargar tus comidas.'
  }
}
async function loadHistory() {
  // Es complementario: si falla, el día igual se puede usar.
  const res = await cachedGet<{ days: NutritionDaySummary[] }>('/v1/nutrition').catch(() => null)
  if (res) days.value = res.days
}
onMounted(() => {
  void loadDay()
  void loadHistory()
})
watch(date, () => {
  day.value = null
  void loadDay()
})

function go(to: string) {
  date.value = to
  window.scrollTo({ top: 0 })
}
function onSaved() {
  editing.value = null
  void loadDay()
  void loadHistory()
}

const title = computed(() => {
  if (date.value === today.value) return 'Hoy'
  if (date.value === addDays(today.value, -1)) return 'Ayer'
  return longDay(date.value)
})
const longDay = (d: string) => formatDay(d, { weekday: 'long', day: 'numeric', month: 'long' })
const meals = computed(() =>
  MEAL_TYPES.flatMap((type) => (day.value?.meals ?? []).filter((m) => m.type === type)),
)
const others = computed(() => days.value.filter((d) => d.date !== date.value))
const describe = (d: NutritionDaySummary) =>
  [
    d.meals && `${d.meals} ${d.meals === 1 ? 'comida' : 'comidas'}`,
    d.waterMl && `${formatNumber(d.waterMl / 1000)} l de agua`,
  ]
    .filter(Boolean)
    .join(' · ')
const arrowClass =
  'flex size-12 items-center justify-center rounded-xl hover:bg-stone-200 disabled:opacity-30 dark:hover:bg-stone-800'
</script>

<template>
  <SubPageHeader title="Comidas y agua" subtitle="Un registro simple, sin contar calorías." />
  <div class="flex flex-col gap-4 px-5 pb-8">
    <div class="flex items-center">
      <button
        type="button"
        :class="arrowClass"
        aria-label="Día anterior"
        @click="go(addDays(date, -1))"
      >
        <ChevronLeft class="size-6" aria-hidden="true" />
      </button>
      <h2
        class="flex-1 text-center text-lg font-semibold first-letter:uppercase"
        aria-live="polite"
      >
        {{ title }}
      </h2>
      <button
        type="button"
        :class="arrowClass"
        :disabled="date >= today"
        aria-label="Día siguiente"
        @click="go(addDays(date, 1))"
      >
        <ChevronRight class="size-6" aria-hidden="true" />
      </button>
    </div>

    <ErrorRetry v-if="error && !day" :message="error" @retry="loadDay" />
    <div v-else-if="!day" class="h-64 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800" />
    <template v-else>
      <WaterCard :key="date" :date="date" :initial="day.waterMl" @saved="loadHistory" />
      <BaseButton block @click="editing = { meal: null }">
        <Plus class="size-5" aria-hidden="true" /> Anotar comida
      </BaseButton>
      <EmptyState
        v-if="!meals.length"
        class="mx-0!"
        :icon="Utensils"
        title="Sin comidas anotadas"
        description="Escribí qué comiste con tus palabras."
      />
      <ul
        v-else
        aria-label="Comidas del día"
        class="divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white shadow-sm dark:divide-stone-800 dark:bg-stone-900"
      >
        <li v-for="m in meals" :key="m.id">
          <button
            type="button"
            class="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left hover:bg-stone-50 dark:hover:bg-stone-800"
            @click="editing = { meal: m }"
          >
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-medium text-brand-700 dark:text-brand-300">
                {{ MEAL_TYPE_LABELS[m.type] }}
              </span>
              <span class="block whitespace-pre-line wrap-anywhere">{{ m.description }}</span>
            </span>
            <Pencil
              class="size-5 shrink-0 text-stone-500 dark:text-stone-400"
              aria-label="Editar"
            />
          </button>
        </li>
      </ul>
    </template>

    <section v-if="others.length" aria-labelledby="days-title" class="mt-2">
      <h2 id="days-title" class="mb-1 font-semibold">Otros días</h2>
      <ul class="divide-y divide-stone-200 dark:divide-stone-800">
        <li v-for="d in others" :key="d.date">
          <button
            type="button"
            class="flex min-h-14 w-full items-center gap-3 py-2 text-left"
            @click="go(d.date)"
          >
            <span class="flex-1">
              <span class="block font-medium first-letter:uppercase">{{ longDay(d.date) }}</span>
              <span class="block text-sm text-stone-600 dark:text-stone-400">{{
                describe(d)
              }}</span>
            </span>
            <ChevronRight class="size-5 text-stone-400" aria-hidden="true" />
          </button>
        </li>
      </ul>
    </section>
  </div>

  <MealSheet
    v-if="editing"
    :date="date"
    :meal="editing.meal ?? undefined"
    @close="editing = null"
    @saved="onSaved"
  />
</template>
