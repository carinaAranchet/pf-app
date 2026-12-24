<script setup lang="ts">
import { CircleAlert, Info, TriangleAlert } from 'lucide-vue-next'
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{ tone?: 'info' | 'warning' | 'danger'; title?: string }>(),
  {
    tone: 'info',
    title: '',
  },
)

const styles = {
  info: 'bg-sky-50 text-sky-900 dark:bg-sky-950 dark:text-sky-100',
  warning: 'bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100',
  danger: 'bg-red-50 text-red-900 dark:bg-red-950 dark:text-red-100',
}
const icon = computed(
  () => ({ info: Info, warning: TriangleAlert, danger: CircleAlert })[props.tone],
)
</script>

<template>
  <div class="flex gap-3 rounded-2xl p-4" :class="styles[tone]" role="note">
    <component :is="icon" class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
    <div class="flex-1 text-sm">
      <p v-if="title" class="mb-1 font-semibold">{{ title }}</p>
      <slot />
    </div>
  </div>
</template>
