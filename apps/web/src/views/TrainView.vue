<script setup lang="ts">
import { BookOpen, CalendarRange, ChevronRight } from 'lucide-vue-next'
import PageHeader from '@/components/PageHeader.vue'
</script>

<template>
  <PageHeader title="Entrenar" subtitle="Tus rutinas y la biblioteca de ejercicios." />
  <div class="flex flex-col gap-3 px-5">
    <RouterLink
      to="/ejercicios"
      class="flex items-center gap-4 rounded-2xl bg-white p-5 shadow-sm transition-colors hover:bg-stone-50 dark:bg-stone-900 dark:hover:bg-stone-800"
    >
      <div class="rounded-xl bg-brand-50 p-3 text-brand-600 dark:bg-brand-950 dark:text-brand-300">
        <BookOpen class="size-6" aria-hidden="true" />
      </div>
      <div class="flex-1">
        <p class="font-semibold">Biblioteca de ejercicios</p>
        <p class="text-sm text-stone-600 dark:text-stone-400">
          Técnica, errores frecuentes y alternativas
        </p>
      </div>
      <ChevronRight class="size-5 text-stone-400" aria-hidden="true" />
    </RouterLink>

    <div
      class="flex items-center gap-4 rounded-2xl border border-dashed border-stone-300 p-5 dark:border-stone-700"
    >
      <div class="rounded-xl bg-stone-100 p-3 text-stone-500 dark:bg-stone-800">
        <CalendarRange class="size-6" aria-hidden="true" />
      </div>
      <div class="flex-1">
        <p class="font-semibold">Mis rutinas</p>
        <p class="text-sm text-stone-600 dark:text-stone-400">
          Muy pronto vas a poder armar y seguir tus rutinas.
        </p>
      </div>
    </div>
  </div>
</template>
