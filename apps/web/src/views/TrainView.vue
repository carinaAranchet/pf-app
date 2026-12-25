<script setup lang="ts">
import { BookOpen, CalendarPlus, ChevronRight, Plus } from 'lucide-vue-next'
import { onMounted, ref } from 'vue'
import EmptyState from '@/components/EmptyState.vue'
import ErrorRetry from '@/components/ErrorRetry.vue'
import PageHeader from '@/components/PageHeader.vue'
import TrainingStatus from '@/components/training/TrainingStatus.vue'
import { ApiError } from '@/lib/api'
import { useRoutinesStore } from '@/stores/routines'

const store = useRoutinesStore()
const error = ref('')

async function load() {
  error.value = ''
  try {
    await store.load()
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'No pudimos cargar tus rutinas.'
  }
}
onMounted(load)

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
const newButton =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 font-semibold text-white transition-colors hover:bg-brand-700'
</script>

<template>
  <PageHeader title="Entrenar" subtitle="Tus rutinas y la biblioteca de ejercicios." />

  <TrainingStatus class="mx-5 mb-6" />

  <section class="mb-6" aria-labelledby="my-routines">
    <h2 id="my-routines" class="mb-3 px-5 text-lg font-semibold">Mis rutinas</h2>
    <ErrorRetry v-if="error && !store.loaded" :message="error" @retry="load" />
    <div
      v-else-if="!store.loaded"
      class="mx-5 h-20 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800"
    />
    <EmptyState
      v-else-if="!store.routines.length"
      :icon="CalendarPlus"
      title="Armá tu primera rutina"
      description="Empezá con una plantilla o elegí vos los ejercicios."
    >
      <RouterLink to="/rutinas/nueva" :class="newButton">Crear rutina</RouterLink>
    </EmptyState>
    <div v-else class="flex flex-col gap-3 px-5">
      <ul class="flex flex-col gap-2">
        <li v-for="r in store.routines" :key="r.id">
          <RouterLink
            :to="`/rutinas/${r.id}`"
            class="flex min-h-16 items-center gap-3 rounded-2xl bg-white p-4 shadow-sm transition-colors hover:bg-stone-50 dark:bg-stone-900 dark:hover:bg-stone-800"
          >
            <div class="min-w-0 flex-1">
              <p class="font-semibold">{{ r.name }}</p>
              <p class="text-sm text-stone-600 dark:text-stone-400">
                {{ plural(r.dayCount, 'día') }} · {{ plural(r.exerciseCount, 'ejercicio') }}
              </p>
              <p v-if="r.isActive" class="text-sm font-medium text-brand-700 dark:text-brand-300">
                La estás siguiendo
              </p>
            </div>
            <ChevronRight class="size-5 shrink-0 text-stone-400" aria-hidden="true" />
          </RouterLink>
        </li>
      </ul>
      <RouterLink to="/rutinas/nueva" :class="newButton">
        <Plus class="size-5" aria-hidden="true" /> Nueva rutina
      </RouterLink>
    </div>
  </section>

  <div class="px-5 pb-6">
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
  </div>
</template>
