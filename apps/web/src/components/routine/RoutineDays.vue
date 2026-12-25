<script setup lang="ts">
import { estimateDayMinutes, formatPlan, ROUTINE_BLOCK_LABELS, type RoutineDay } from '@pf/shared'
import ConflictBadge from '@/components/exercise/ConflictBadge.vue'
import ExerciseMedia from '@/components/exercise/ExerciseMedia.vue'
import { groupByBlock } from '@/lib/routine-draft'

/** Días de una rutina, en modo lectura. */
defineProps<{ days: RoutineDay[] }>()
defineSlots<{ actions?: (props: { day: RoutineDay }) => unknown }>()
</script>

<template>
  <div class="flex flex-col gap-6">
    <section v-for="day in days" :key="day.id">
      <div class="mb-2 flex items-baseline justify-between gap-3">
        <h2 class="text-lg font-semibold">{{ day.name }}</h2>
        <p v-if="day.items.length" class="shrink-0 text-sm text-stone-600 dark:text-stone-400">
          ~{{ estimateDayMinutes(day.items) }} min
        </p>
      </div>
      <p v-if="!day.items.length" class="text-sm text-stone-600 dark:text-stone-400">
        Este día no tiene ejercicios.
      </p>
      <div v-for="group in groupByBlock(day.items)" :key="group.block" class="mb-3">
        <h3 class="mb-1.5 text-sm font-medium text-stone-600 dark:text-stone-400">
          {{ ROUTINE_BLOCK_LABELS[group.block] }}
        </h3>
        <ul class="flex flex-col gap-2">
          <li v-for="item in group.items" :key="item.id">
            <RouterLink
              :to="`/ejercicios/${item.exercise.slug}`"
              class="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm transition-colors hover:bg-stone-50 dark:bg-stone-900 dark:hover:bg-stone-800"
            >
              <ExerciseMedia
                :media-key="item.exercise.mediaKey"
                :name="item.exercise.name"
                compact
              />
              <div class="min-w-0 flex-1">
                <p class="font-semibold">{{ item.exercise.name }}</p>
                <p class="text-sm text-stone-600 dark:text-stone-400">{{ formatPlan(item) }}</p>
                <p v-if="item.notes" class="text-sm text-stone-500 dark:text-stone-400">
                  {{ item.notes }}
                </p>
                <ConflictBadge class="mt-1" :conflicts="item.exercise.conflicts" />
              </div>
            </RouterLink>
          </li>
        </ul>
      </div>
      <slot v-if="day.items.length" name="actions" :day="day" />
    </section>
  </div>
</template>
