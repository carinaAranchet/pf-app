<script setup lang="ts">
defineProps<{ title: string; subtitle?: string }>()
</script>

<template>
  <header class="flex gap-3 px-5 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-4">
    <div class="min-w-0 flex-1">
      <h1 class="text-2xl font-bold tracking-tight wrap-anywhere">{{ title }}</h1>
      <p v-if="subtitle" class="mt-1 text-stone-600 dark:text-stone-400">{{ subtitle }}</p>
    </div>
    <slot name="action" />
  </header>
</template>
