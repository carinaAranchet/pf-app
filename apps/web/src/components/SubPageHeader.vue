<script setup lang="ts">
import { ChevronLeft } from 'lucide-vue-next'
import { useRouter } from 'vue-router'

const props = defineProps<{ title: string; subtitle?: string; back?: string }>()
const router = useRouter()

function goBack() {
  if (window.history.state?.back) router.back()
  else router.push(props.back ?? '/')
}
</script>

<template>
  <header class="px-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3">
    <button
      type="button"
      class="mb-1 inline-flex min-h-11 items-center gap-1 rounded-xl px-2 font-medium text-brand-700 dark:text-brand-300"
      @click="goBack"
    >
      <ChevronLeft class="size-5" aria-hidden="true" /> Volver
    </button>
    <div class="px-2">
      <h1 class="text-2xl font-bold tracking-tight">{{ title }}</h1>
      <p v-if="subtitle" class="mt-1 text-stone-600 dark:text-stone-400">{{ subtitle }}</p>
    </div>
  </header>
</template>
