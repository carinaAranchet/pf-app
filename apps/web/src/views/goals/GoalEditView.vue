<script setup lang="ts">
import {
  GOAL_CATEGORIES,
  GOAL_CATEGORY_LABELS,
  GOAL_LIMITS,
  goalInputSchema,
  goalUnit,
  MEASUREMENTS,
  type ExerciseSummary,
  type GoalCategory,
  type GoalInput,
  type GoalMetric,
  type MeasurementKey,
} from '@pf/shared'
import { ChevronRight, Plus, X } from 'lucide-vue-next'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AlertBox from '@/components/AlertBox.vue'
import BaseButton from '@/components/BaseButton.vue'
import ChipButton from '@/components/ChipButton.vue'
import ChoiceCard from '@/components/ChoiceCard.vue'
import ErrorRetry from '@/components/ErrorRetry.vue'
import FormError from '@/components/FormError.vue'
import NumberStepper from '@/components/NumberStepper.vue'
import HealthConsent from '@/components/profile/HealthConsent.vue'
import ExercisePicker from '@/components/routine/ExercisePicker.vue'
import SubPageHeader from '@/components/SubPageHeader.vue'
import TextField from '@/components/TextField.vue'
import { useAction } from '@/composables/useAction'
import { formatNumber, localDay, toNumber } from '@/lib/format'
import { useGoalsStore } from '@/stores/goals'
import { useProfileStore } from '@/stores/profile'

const METRICS: { value: GoalMetric; label: string; hint: string }[] = [
  { value: 'habit', label: 'Un hábito', hint: 'Repetir algo varios días por semana' },
  { value: 'exercise_weight', label: 'Levantar más peso', hint: 'En un ejercicio que elijas' },
  { value: 'sessions', label: 'Completar entrenamientos', hint: 'Una cantidad en total' },
  { value: 'measurement', label: 'Peso o medidas', hint: 'Con los registros que cargues' },
  { value: 'manual', label: 'Otra cosa', hint: 'Lo que quieras medir: km, minutos…' },
]
const MANUAL_CATEGORIES = GOAL_CATEGORIES.filter((c) => c !== 'habito' && c !== 'composicion')

const route = useRoute()
const router = useRouter()
const store = useGoalsStore()
const profile = useProfileStore()
const id = route.params.id as string | undefined
const loading = useAction()
const { busy, error, run } = useAction()
const ready = ref(false)

const metric = ref<GoalMetric | null>(null)
const title = ref('')
const category = ref<GoalCategory>('resistencia')
const unit = ref('')
const exercise = ref<Pick<ExerciseSummary, 'id' | 'name'> | null>(null)
const measurement = ref<MeasurementKey>('weightKg')
const perWeek = ref<number | null>(3)
const start = ref('')
const target = ref('')
const startDate = ref(localDay())
const targetDate = ref('')
const milestones = ref<number[]>([])
const milestone = ref('')
const picking = ref(false)
const errors = ref<Record<string, string>>({})

const toText = (n: number) => String(n).replace('.', ',')

async function load() {
  const ok = await loading.run(async () => {
    await Promise.all([profile.load(), id && store.load()])
  })
  if (!ok) return
  if (id) {
    const goal = store.goals?.find((g) => g.id === id)
    if (!goal) return router.replace('/objetivos')
    metric.value = goal.metric
    title.value = goal.title
    category.value = goal.category
    unit.value = goal.unit ?? ''
    exercise.value = goal.exerciseId ? { id: goal.exerciseId, name: goal.exerciseName ?? '' } : null
    measurement.value = goal.measurement ?? 'weightKg'
    perWeek.value = goal.targetValue
    start.value = toText(goal.startValue)
    target.value = toText(goal.targetValue)
    startDate.value = goal.startDate
    targetDate.value = goal.targetDate ?? ''
    milestones.value = [...goal.milestones]
  }
  ready.value = true
}
onMounted(load)

// En un objetivo nuevo, el peso actual ya se conoce.
watch([metric, measurement], ([m, key]) => {
  if (id) return
  const weight = profile.profile?.weightKg
  start.value = m === 'measurement' && key === 'weightKg' && weight ? toText(weight) : ''
  errors.value = {}
})

const hasStart = computed(() => metric.value !== 'habit' && metric.value !== 'sessions')
const shownUnit = computed(() =>
  metric.value
    ? goalUnit({
        metric: metric.value,
        unit: unit.value.trim() || null,
        measurement: measurement.value,
      })
    : '',
)
/** Los que se calculan solos ya se entienden sin escribir un nombre. */
const suggestedTitle = computed(() => {
  const goal = target.value.trim()
  if (!goal) return ''
  if (metric.value === 'exercise_weight') {
    return exercise.value ? `${exercise.value.name}: ${goal} kg` : ''
  }
  if (metric.value === 'sessions') return `Completar ${goal} entrenamientos`
  if (metric.value === 'measurement') {
    const measure = MEASUREMENTS.find((m) => m.key === measurement.value)!
    return `${measure.label}: ${goal} ${measure.unit}`
  }
  return ''
})
const namePlaceholder = computed(
  () =>
    suggestedTitle.value ||
    { habit: 'Ej.: caminar 30 minutos', manual: 'Ej.: correr 10 km' }[metric.value as string] ||
    '',
)

const isAmount = (n: number | null): n is number => n !== null && n >= 0 && n <= 100_000

function addMilestone() {
  const value = toNumber(milestone.value)
  if (!isAmount(value)) {
    errors.value = { ...errors.value, milestones: 'Escribí un número válido.' }
    return
  }
  const rest = Object.entries(errors.value).filter(([key]) => key !== 'milestones')
  errors.value = Object.fromEntries(rest)
  const from = toNumber(start.value) ?? 0
  // En el orden en que se van a cumplir.
  milestones.value = [...new Set([...milestones.value, value])].sort(
    (a, b) => Math.abs(a - from) - Math.abs(b - from),
  )
  milestone.value = ''
}

async function save() {
  if (!metric.value) return
  errors.value = {}
  error.value = ''
  // Lo que quedó escrito sin tocar "Agregar" también cuenta.
  if (metric.value !== 'habit' && milestone.value.trim()) {
    addMilestone()
    if (errors.value.milestones) return
  }
  const isHabit = metric.value === 'habit'
  const from = hasStart.value ? toNumber(start.value) : 0
  const to = isHabit ? perWeek.value : toNumber(target.value)
  if (!isAmount(from)) errors.value.startValue = 'Escribí un número válido.'
  if (!isAmount(to)) errors.value.targetValue = 'Escribí un número válido.'
  if (Object.keys(errors.value).length) return

  const input: GoalInput = {
    title: title.value.trim() || suggestedTitle.value,
    category:
      metric.value === 'manual'
        ? category.value
        : (({ exercise_weight: 'fuerza', measurement: 'composicion' }[metric.value as string] as
            GoalCategory | undefined) ?? 'habito'),
    metric: metric.value,
    unit: metric.value === 'manual' ? unit.value.trim() || null : null,
    exerciseId: metric.value === 'exercise_weight' ? (exercise.value?.id ?? null) : null,
    measurement: metric.value === 'measurement' ? measurement.value : null,
    startValue: from!,
    targetValue: to!,
    startDate: startDate.value,
    targetDate: targetDate.value || null,
    milestones: isHabit ? [] : milestones.value,
  }
  const parsed = goalInputSchema.safeParse(input)
  if (!parsed.success) {
    for (const issue of parsed.error.issues) errors.value[String(issue.path[0])] ??= issue.message
    return
  }
  await run(async () => {
    const saved = id ? (await store.update(id, parsed.data), id) : await store.create(parsed.data)
    await router.replace(`/objetivos/${saved}`)
  })
}

function pick(e: ExerciseSummary) {
  exercise.value = e
  picking.value = false
}
</script>

<template>
  <SubPageHeader :title="id ? 'Editar objetivo' : 'Nuevo objetivo'" back="/objetivos" />
  <ErrorRetry v-if="loading.error.value" :message="loading.error.value" @retry="load" />
  <form v-else-if="ready" class="flex flex-col gap-6 px-5 pb-10" novalidate @submit.prevent="save">
    <fieldset v-if="!id">
      <legend class="mb-2 font-semibold">¿Qué querés lograr?</legend>
      <div role="radiogroup" class="flex flex-col gap-2">
        <ChoiceCard
          v-for="m in METRICS"
          v-show="!metric || metric === m.value"
          :key="m.value"
          :label="m.label"
          :hint="m.hint"
          :selected="metric === m.value"
          @select="metric = metric === m.value ? null : m.value"
        />
      </div>
      <p v-if="metric" class="mt-2 text-sm text-stone-600 dark:text-stone-400">
        Tocalo de nuevo para elegir otro.
      </p>
    </fieldset>

    <HealthConsent
      v-if="metric === 'measurement' && !profile.hasHealthConsent"
      :busy="busy"
      @accept="run(profile.giveHealthConsent)"
    />
    <template v-else-if="metric">
      <div v-if="metric === 'exercise_weight'">
        <button
          type="button"
          class="flex min-h-16 w-full items-center gap-3 rounded-2xl bg-white px-4 py-3 text-left shadow-sm dark:bg-stone-900"
          @click="picking = true"
        >
          <span class="flex-1">
            <span class="block text-sm text-stone-600 dark:text-stone-400">Ejercicio</span>
            <span class="block font-semibold">{{ exercise?.name ?? 'Elegir' }}</span>
          </span>
          <ChevronRight class="size-5 text-stone-400" aria-hidden="true" />
        </button>
        <p
          v-if="errors.exerciseId"
          class="mt-1 text-sm text-red-600 dark:text-red-400"
          role="alert"
        >
          {{ errors.exerciseId }}
        </p>
      </div>

      <fieldset v-if="metric === 'measurement'">
        <legend class="mb-2 font-semibold">Medida</legend>
        <div role="radiogroup" class="flex flex-wrap gap-2">
          <ChipButton
            v-for="m in MEASUREMENTS"
            :key="m.key"
            :selected="measurement === m.key"
            @click="measurement = m.key"
          >
            {{ m.label }}
          </ChipButton>
        </div>
      </fieldset>

      <template v-if="metric === 'manual'">
        <TextField
          v-model="unit"
          label="¿En qué se mide?"
          placeholder="km, minutos, páginas…"
          :maxlength="12"
          :error="errors.unit"
        />
        <fieldset>
          <legend class="mb-2 text-sm font-medium text-stone-700 dark:text-stone-300">Tipo</legend>
          <div role="radiogroup" class="flex flex-wrap gap-2">
            <ChipButton
              v-for="c in MANUAL_CATEGORIES"
              :key="c"
              :selected="category === c"
              @click="category = c"
            >
              {{ GOAL_CATEGORY_LABELS[c] }}
            </ChipButton>
          </div>
        </fieldset>
      </template>

      <NumberStepper
        v-if="metric === 'habit'"
        v-model="perWeek"
        label="Días por semana"
        :min="1"
        :max="7"
      />
      <div v-else class="grid gap-3" :class="hasStart ? 'grid-cols-2' : ''">
        <TextField
          v-if="hasStart"
          v-model="start"
          label="Hoy"
          :suffix="shownUnit.length <= 3 ? shownUnit : ''"
          inputmode="decimal"
          :error="errors.startValue"
        />
        <TextField
          v-model="target"
          :label="metric === 'sessions' ? '¿Cuántos entrenamientos?' : 'Meta'"
          :suffix="shownUnit.length <= 3 ? shownUnit : ''"
          inputmode="decimal"
          :error="errors.targetValue"
        />
      </div>

      <TextField
        v-model="title"
        label="Nombre"
        :placeholder="namePlaceholder"
        :maxlength="GOAL_LIMITS.title"
        :error="errors.title"
      />

      <div class="grid grid-cols-2 gap-3">
        <TextField v-model="startDate" type="date" label="Desde" :error="errors.startDate" />
        <TextField
          v-model="targetDate"
          type="date"
          label="Hasta (opcional)"
          :min="startDate"
          :error="errors.targetDate"
        />
      </div>

      <section v-if="metric !== 'habit'">
        <h2 class="text-sm font-medium text-stone-700 dark:text-stone-300">
          Metas intermedias (opcional)
        </h2>
        <ul v-if="milestones.length" class="mt-2 flex flex-wrap gap-2">
          <li v-for="m in milestones" :key="m">
            <button
              type="button"
              class="flex min-h-12 items-center gap-2 rounded-full bg-stone-200 px-4 text-sm font-medium dark:bg-stone-800"
              :aria-label="`Quitar la meta de ${formatNumber(m)} ${shownUnit}`"
              @click="milestones = milestones.filter((v) => v !== m)"
            >
              {{ formatNumber(m) }} {{ shownUnit }} <X class="size-4" aria-hidden="true" />
            </button>
          </li>
        </ul>
        <div v-if="milestones.length < GOAL_LIMITS.milestones" class="mt-2 flex gap-2">
          <input
            v-model="milestone"
            inputmode="decimal"
            autocomplete="off"
            aria-label="Nueva meta intermedia"
            class="min-h-12 w-full min-w-0 rounded-xl border border-stone-300 bg-white px-4 text-base focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-stone-700 dark:bg-stone-900"
            @keydown.enter.prevent="addMilestone"
          />
          <BaseButton variant="secondary" @click="addMilestone">
            <Plus class="size-5" aria-hidden="true" /> Agregar
          </BaseButton>
        </div>
        <p
          v-if="errors.milestones"
          class="mt-1 text-sm text-red-600 dark:text-red-400"
          role="alert"
        >
          {{ errors.milestones }}
        </p>
      </section>

      <AlertBox v-if="metric === 'measurement'" tone="info">
        Los límites son generales y no reemplazan la indicación de un profesional de la salud.
      </AlertBox>
      <FormError :message="error" />
      <BaseButton type="submit" block :loading="busy">Guardar</BaseButton>
    </template>
  </form>

  <ExercisePicker
    v-if="picking"
    single
    :used-ids="exercise ? [exercise.id] : []"
    @pick="pick"
    @close="picking = false"
  />
</template>
