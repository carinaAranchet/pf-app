<script setup lang="ts">
import {
  addDays,
  GOAL_CATEGORY_LABELS,
  GOAL_STATUS_LABELS,
  goalUnit,
  habitStatus,
  isReached,
  weekStart,
  type GoalStatus,
} from '@pf/shared'
import { Check, Circle, CircleCheck, Pause, Pencil, Play, Plus, Trash2 } from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BaseButton from '@/components/BaseButton.vue'
import ErrorRetry from '@/components/ErrorRetry.vue'
import FormError from '@/components/FormError.vue'
import EntrySheet from '@/components/goals/EntrySheet.vue'
import ProgressBar from '@/components/goals/ProgressBar.vue'
import TrendChart from '@/components/progress/TrendChart.vue'
import SubPageHeader from '@/components/SubPageHeader.vue'
import { useAction } from '@/composables/useAction'
import { useToday } from '@/composables/useToday'
import { formatDay, formatNumber } from '@/lib/format'
import { goalPercent, goalPoints, goalSummary, habitDays } from '@/lib/goals'
import { useGoalsStore } from '@/stores/goals'

const id = useRoute().params.id as string
const router = useRouter()
const store = useGoalsStore()
const today = useToday()
const loading = useAction()
const { busy, error, run } = useAction()
const adding = ref(false)

const load = () => loading.run(store.load)
onMounted(load)

const goal = computed(() => store.goals?.find((g) => g.id === id))
const isHabit = computed(() => goal.value?.metric === 'habit')
const closed = computed(
  () => goal.value?.status === 'completed' || goal.value?.status === 'cancelled',
)
const longDay = (day: string) => formatDay(day, { day: 'numeric', month: 'long', year: 'numeric' })
const withUnit = (n: number) => `${formatNumber(n)} ${goalUnit(goal.value!)}`

const subtitle = computed(() => {
  const g = goal.value
  if (!g) return ''
  return [
    g.status === 'active' ? GOAL_CATEGORY_LABELS[g.category] : GOAL_STATUS_LABELS[g.status],
    g.targetDate && `Hasta el ${longDay(g.targetDate)}`,
  ]
    .filter(Boolean)
    .join(' · ')
})

const week = computed(() => {
  const done = new Set(goal.value ? habitDays(goal.value) : [])
  const monday = weekStart(today.value)
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(monday, i)
    return {
      day,
      letter: 'LMMJVSD'[i],
      name: formatDay(day, { weekday: 'long' }),
      done: done.has(day),
      future: day > today.value,
    }
  })
})
const streak = computed(() =>
  goal.value ? habitStatus(habitDays(goal.value), today.value, goal.value.targetValue).streak : 0,
)
const points = computed(() =>
  goal.value
    ? goalPoints(goal.value).map((p) => ({
        x: Date.parse(p.date),
        value: p.value,
        tick: formatDay(p.date),
        label: longDay(p.date),
      }))
    : [],
)
const source = computed(() => {
  const g = goal.value
  if (g?.metric === 'exercise_weight') return `Se actualiza solo cuando entrenás ${g.exerciseName}.`
  if (g?.metric === 'sessions') return 'Se actualiza solo con cada entrenamiento.'
  return ''
})
const reached = computed(
  () =>
    goal.value?.status === 'active' &&
    !isHabit.value &&
    isReached(goal.value, goal.value.targetValue),
)

const setStatus = (status: GoalStatus) => run(() => store.setStatus(id, status))
function cancel() {
  if (window.confirm('¿Cancelar este objetivo? Podés retomarlo cuando quieras.')) {
    void setStatus('cancelled')
  }
}
async function remove() {
  if (!window.confirm('¿Eliminar este objetivo y lo que anotaste? No se puede deshacer.')) return
  if (await run(() => store.remove(id))) await router.replace('/objetivos')
}
function removeEntry(date: string) {
  if (window.confirm(`¿Borrar lo que anotaste el ${longDay(date)}?`)) {
    void run(() => store.removeEntry(id, date))
  }
}
</script>

<template>
  <SubPageHeader :title="goal?.title ?? 'Objetivo'" :subtitle="subtitle" back="/objetivos" />
  <div class="flex flex-col gap-4 px-5 pb-8">
    <template v-if="!goal">
      <ErrorRetry v-if="loading.error.value" :message="loading.error.value" @retry="load" />
      <div
        v-else-if="!store.goals"
        class="h-52 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800"
      />
      <p v-else class="py-8 text-center text-stone-600 dark:text-stone-400">
        No encontramos ese objetivo.
      </p>
    </template>
    <template v-else>
      <section
        v-if="reached"
        class="rounded-2xl bg-brand-50 p-5 text-brand-900 dark:bg-brand-950 dark:text-brand-100"
      >
        <p class="mb-3 text-lg font-bold">¡Llegaste a tu meta!</p>
        <BaseButton block :loading="busy" @click="setStatus('completed')">
          Marcar como cumplido
        </BaseButton>
      </section>

      <section aria-label="Avance" class="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900">
        <template v-if="isHabit">
          <p class="mb-4 text-xl font-bold">{{ goalSummary(goal, today).split(' · ')[0] }}</p>
          <ul class="grid grid-cols-7 text-center text-xs">
            <li v-for="d in week" :key="d.day" class="flex flex-col items-center gap-1">
              <!-- El área táctil ocupa toda la columna, más ancha que el círculo. -->
              <button
                type="button"
                role="checkbox"
                :aria-checked="d.done"
                :aria-label="`${d.name}${d.day === today ? ', hoy' : ''}`"
                :disabled="busy || closed || d.future"
                class="flex h-12 w-full items-center justify-center disabled:cursor-not-allowed"
                @click="run(() => store.toggleDay(goal!, d.day))"
              >
                <span
                  class="flex size-9 items-center justify-center rounded-full border-2"
                  :class="[
                    d.done
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : d.future
                        ? 'border-dashed border-stone-300 dark:border-stone-700'
                        : 'border-stone-400 dark:border-stone-500',
                    d.day === today
                      ? 'ring-2 ring-brand-600 ring-offset-2 ring-offset-white dark:ring-brand-400 dark:ring-offset-stone-900'
                      : '',
                  ]"
                >
                  <Check v-if="d.done" class="size-5" stroke-width="3" aria-hidden="true" />
                </span>
              </button>
              <span class="text-stone-600 dark:text-stone-400" aria-hidden="true">
                {{ d.letter }}
              </span>
            </li>
          </ul>
          <p class="mt-4 text-stone-700 dark:text-stone-300">
            <template v-if="streak">
              Llevás
              <strong>{{ streak }} {{ streak === 1 ? 'semana' : 'semanas seguidas' }}</strong>
              cumpliendo tu meta.
            </template>
            <template v-else>Tocá un día para marcarlo.</template>
          </p>
        </template>
        <template v-else>
          <div class="mb-2 flex items-baseline justify-between gap-3">
            <p class="text-xl font-bold">{{ goalSummary(goal, today) }}</p>
            <p class="shrink-0 font-semibold text-brand-700 dark:text-brand-300">
              {{ goalPercent(goal) }} %
            </p>
          </div>
          <ProgressBar :percent="goalPercent(goal)" label="Avance" />
          <p v-if="source" class="mt-3 text-sm text-stone-600 dark:text-stone-400">{{ source }}</p>
          <RouterLink
            v-if="goal.metric === 'measurement' && !closed"
            to="/progreso/medidas"
            class="mt-2 -mb-3 flex min-h-12 items-center font-medium text-brand-700 dark:text-brand-300"
          >
            Registrar medidas
          </RouterLink>
          <BaseButton
            v-if="goal.metric === 'manual' && !closed"
            class="mt-4"
            block
            @click="adding = true"
          >
            <Plus class="size-5" aria-hidden="true" /> Anotar avance
          </BaseButton>
        </template>
      </section>

      <section
        v-if="!isHabit && goal.milestones.length"
        aria-labelledby="milestones-title"
        class="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900"
      >
        <h2 id="milestones-title" class="mb-2 font-semibold">Metas intermedias</h2>
        <ul>
          <li v-for="m in goal.milestones" :key="m" class="flex items-center gap-3 py-1.5">
            <component
              :is="isReached(goal, m) ? CircleCheck : Circle"
              class="size-6 shrink-0"
              :class="isReached(goal, m) ? 'text-brand-600 dark:text-brand-400' : 'text-stone-400'"
              aria-hidden="true"
            />
            {{ withUnit(m) }}
            <span v-if="isReached(goal, m)" class="sr-only">, lograda</span>
          </li>
        </ul>
      </section>

      <section
        v-if="!isHabit && points.length > 1"
        aria-label="Evolución"
        class="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900"
      >
        <TrendChart
          kind="line"
          label="Avance"
          :points="points"
          :format="withUnit"
          :reference="{ value: goal.targetValue, label: 'Meta' }"
        />
      </section>

      <section v-if="goal.metric === 'manual' && goal.history.length" aria-labelledby="log-title">
        <h2 id="log-title" class="mb-1 font-semibold">Registros</h2>
        <ul class="divide-y divide-stone-200 dark:divide-stone-800">
          <li v-for="p in [...goal.history].reverse()" :key="p.date" class="flex items-center py-1">
            <p class="flex-1">
              <span class="font-medium">{{ withUnit(p.value) }}</span>
              <span class="ml-2 text-sm text-stone-600 dark:text-stone-400">
                {{ longDay(p.date) }}
              </span>
            </p>
            <button
              v-if="!closed"
              type="button"
              class="flex size-12 items-center justify-center rounded-xl text-stone-600 hover:text-red-600 dark:text-stone-400"
              :aria-label="`Borrar lo del ${longDay(p.date)}`"
              :disabled="busy"
              @click="removeEntry(p.date)"
            >
              <Trash2 class="size-5" aria-hidden="true" />
            </button>
          </li>
        </ul>
      </section>

      <FormError :message="error" />

      <div class="mt-2 grid grid-cols-2 gap-2">
        <template v-if="goal.status === 'active' || goal.status === 'paused'">
          <BaseButton variant="secondary" @click="router.push(`/objetivos/${id}/editar`)">
            <Pencil class="size-5" aria-hidden="true" /> Editar
          </BaseButton>
          <BaseButton
            v-if="goal.status === 'active'"
            variant="secondary"
            :disabled="busy"
            @click="setStatus('paused')"
          >
            <Pause class="size-5" aria-hidden="true" /> Pausar
          </BaseButton>
          <BaseButton v-else :disabled="busy" @click="setStatus('active')">
            <Play class="size-5" aria-hidden="true" /> Retomar
          </BaseButton>
          <BaseButton
            v-if="!reached"
            class="col-span-2"
            variant="secondary"
            :disabled="busy"
            @click="setStatus('completed')"
          >
            <Check class="size-5" aria-hidden="true" /> Marcar como cumplido
          </BaseButton>
          <BaseButton variant="ghost" :disabled="busy" @click="cancel">Cancelar</BaseButton>
        </template>
        <BaseButton v-else variant="secondary" :disabled="busy" @click="setStatus('active')">
          <Play class="size-5" aria-hidden="true" /> Retomar
        </BaseButton>
        <BaseButton variant="ghost" :disabled="busy" @click="remove">Eliminar</BaseButton>
      </div>
    </template>
  </div>

  <EntrySheet v-if="adding && goal" :goal="goal" :today="today" @close="adding = false" />
</template>
