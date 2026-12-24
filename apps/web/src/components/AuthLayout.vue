<script setup lang="ts">
defineProps<{ title: string; subtitle?: string }>()
</script>

<template>
  <main class="flex min-h-dvh flex-col justify-center px-6 py-10">
    <div class="mb-8 flex flex-col items-center gap-4 text-center">
      <img src="/logo.svg" alt="" class="size-16" />
      <div>
        <h1 class="text-2xl font-bold tracking-tight">{{ title }}</h1>
        <p v-if="subtitle" class="mt-1 text-stone-600 dark:text-stone-400">{{ subtitle }}</p>
      </div>
    </div>
    <slot />
    <div class="mt-8 text-center text-sm text-stone-600 dark:text-stone-400">
      <slot name="footer" />
    </div>
  </main>
</template>
