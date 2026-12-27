<script setup lang="ts">
defineProps<{ percent: number; label: string }>()
</script>

<template>
  <div
    role="progressbar"
    :aria-label="label"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-valuenow="percent"
    class="h-2.5 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800"
  >
    <div
      class="h-full rounded-full bg-brand-600 transition-[width] dark:bg-brand-400"
      :style="{ width: `${percent}%` }"
    />
  </div>
</template>
