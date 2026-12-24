<script setup lang="ts">
import type { ExerciseConflict } from '@pf/shared'
import { TriangleAlert } from 'lucide-vue-next'
import { computed } from 'vue'

const props = defineProps<{ conflicts: ExerciseConflict[] }>()
const strict = computed(() => props.conflicts.some((c) => c.severity === 'estricta'))
</script>

<template>
  <span
    v-if="conflicts.length"
    class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold"
    :class="
      strict
        ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200'
        : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200'
    "
  >
    <TriangleAlert class="size-3.5" aria-hidden="true" />
    {{ strict ? 'No recomendado' : 'Con precaución' }}
  </span>
</template>
