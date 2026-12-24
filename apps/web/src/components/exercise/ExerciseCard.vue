<script setup lang="ts">
import {
  DIFFICULTY_LABELS,
  EQUIPMENT_LABELS,
  MUSCLE_GROUP_LABELS,
  type ExerciseSummary,
} from '@pf/shared'
import { computed } from 'vue'
import ConflictBadge from './ConflictBadge.vue'
import ExerciseMedia from './ExerciseMedia.vue'
import FavoriteButton from './FavoriteButton.vue'

const props = defineProps<{ exercise: ExerciseSummary }>()
const equipment = computed(() =>
  props.exercise.equipment.length
    ? props.exercise.equipment.map((e) => EQUIPMENT_LABELS[e]).join(', ')
    : 'Sin equipamiento',
)
</script>

<template>
  <RouterLink
    :to="`/ejercicios/${exercise.slug}`"
    class="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm transition-colors hover:bg-stone-50 dark:bg-stone-900 dark:hover:bg-stone-800"
  >
    <ExerciseMedia :media-key="exercise.mediaKey" :name="exercise.name" compact />
    <div class="min-w-0 flex-1">
      <p class="truncate font-semibold">{{ exercise.name }}</p>
      <p class="truncate text-sm text-stone-600 dark:text-stone-400">
        {{ MUSCLE_GROUP_LABELS[exercise.primaryMuscle] }} ·
        {{ DIFFICULTY_LABELS[exercise.difficulty] }}
      </p>
      <p class="truncate text-xs text-stone-500 dark:text-stone-500">{{ equipment }}</p>
      <ConflictBadge class="mt-1" :conflicts="exercise.conflicts" />
    </div>
    <FavoriteButton
      :exercise-id="exercise.id"
      :name="exercise.name"
      :favorite="exercise.isFavorite"
    />
  </RouterLink>
</template>
