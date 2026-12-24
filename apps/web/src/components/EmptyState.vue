<script setup lang="ts">
import type { Component } from 'vue'

defineProps<{ icon: Component; title: string; description: string }>()
</script>

<template>
  <div
    class="mx-5 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-stone-300 px-6 py-10 text-center dark:border-stone-700"
  >
    <div class="rounded-full bg-brand-50 p-3 text-brand-600 dark:bg-brand-950 dark:text-brand-300">
      <component :is="icon" class="size-7" aria-hidden="true" />
    </div>
    <h2 class="text-lg font-semibold">{{ title }}</h2>
    <p class="text-stone-600 dark:text-stone-400">{{ description }}</p>
    <slot />
  </div>
</template>
