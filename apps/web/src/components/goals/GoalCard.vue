<script setup lang="ts">
import { GOAL_STATUS_LABELS, habitStatus, type Goal } from '@pf/shared'
import { Check } from 'lucide-vue-next'
import { computed } from 'vue'
import { formatDay } from '@/lib/format'
import { goalPercent, goalSummary, habitDays } from '@/lib/goals'
import ProgressBar from './ProgressBar.vue'

const props = defineProps<{ goal: Goal; today: string; busy?: boolean }>()
defineEmits<{ toggle: [] }>()

const isHabit = computed(() => props.goal.metric === 'habit')
const habit = computed(() =>
  habitStatus(habitDays(props.goal), props.today, props.goal.targetValue),
)
const percent = computed(() =>
  isHabit.value
    ? Math.min(100, Math.round((habit.value.thisWeek / props.goal.targetValue) * 100))
    : goalPercent(props.goal),
)
const note = computed(() => {
  if (props.goal.status !== 'active') return GOAL_STATUS_LABELS[props.goal.status]
  return props.goal.targetDate ? `Hasta el ${formatDay(props.goal.targetDate)}` : ''
})
</script>

<template>
  <div class="flex items-center gap-2 rounded-2xl bg-white pr-3 shadow-sm dark:bg-stone-900">
    <RouterLink :to="`/objetivos/${goal.id}`" class="min-w-0 flex-1 rounded-2xl p-4 pr-2">
      <span class="block font-semibold wrap-anywhere">{{ goal.title }}</span>
      <span class="mb-2 block text-sm text-stone-600 dark:text-stone-400">
        {{ goalSummary(goal, today) }}<template v-if="note"> · {{ note }}</template>
      </span>
      <ProgressBar :percent="percent" :label="`Avance de ${goal.title}`" />
    </RouterLink>
    <button
      v-if="isHabit && goal.status === 'active'"
      type="button"
      role="checkbox"
      :aria-checked="habit.doneToday"
      :aria-label="`${goal.title}, hoy`"
      :disabled="busy"
      class="flex size-12 shrink-0 items-center justify-center rounded-full border-2 transition-colors"
      :class="
        habit.doneToday
          ? 'border-brand-600 bg-brand-600 text-white'
          : 'border-stone-300 text-stone-400 dark:border-stone-600 dark:text-stone-500'
      "
      @click="$emit('toggle')"
    >
      <Check class="size-6" stroke-width="3" aria-hidden="true" />
    </button>
    <span
      v-else-if="!isHabit"
      class="w-12 shrink-0 text-right font-semibold text-brand-700 tabular-nums dark:text-brand-300"
      aria-hidden="true"
    >
      {{ percent }} %
    </span>
  </div>
</template>
