<script setup lang="ts">
import { ChevronRight, Target } from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import { useAction } from '@/composables/useAction'
import { useGoalsStore } from '@/stores/goals'
import GoalCard from './GoalCard.vue'

/** Estado de los objetivos activos en Inicio (RF-093). Los hábitos primero: se marcan desde acá. */
defineProps<{ today: string }>()
const store = useGoalsStore()
const { busy, error, run } = useAction()

const SHOWN = 4
const shown = computed(() =>
  [...store.active]
    .sort((a, b) => Number(b.metric === 'habit') - Number(a.metric === 'habit'))
    .slice(0, SHOWN),
)
// Si falla, Inicio sigue sirviendo sin esta sección.
const failed = ref(false)
onMounted(() => store.load().catch(() => (failed.value = true)))
</script>

<template>
  <section v-if="store.goals" aria-labelledby="goals-title">
    <template v-if="shown.length">
      <div class="flex items-center justify-between">
        <h2 id="goals-title" class="font-semibold">Objetivos</h2>
        <RouterLink
          to="/objetivos"
          class="flex min-h-12 items-center gap-1 font-medium text-brand-700 dark:text-brand-300"
        >
          {{ store.active.length > SHOWN ? `Ver los ${store.active.length}` : 'Ver todos' }}
          <ChevronRight class="size-5" aria-hidden="true" />
        </RouterLink>
      </div>
      <ul class="flex flex-col gap-2">
        <li v-for="g in shown" :key="g.id">
          <GoalCard
            :goal="g"
            :today="today"
            :busy="busy"
            @toggle="run(() => store.toggleDay(g, today))"
          />
        </li>
      </ul>
      <p v-if="error" class="mt-2 text-sm text-red-700 dark:text-red-300" role="alert">
        {{ error }}
      </p>
    </template>
    <RouterLink
      v-else
      to="/objetivos"
      class="flex items-center gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200 transition-colors hover:bg-stone-50 dark:bg-stone-900 dark:ring-stone-800 dark:hover:bg-stone-800"
    >
      <Target class="size-8 shrink-0 text-brand-600 dark:text-brand-400" aria-hidden="true" />
      <span>
        <span id="goals-title" class="block font-semibold">Ponete un objetivo</span>
        <span class="block text-sm text-stone-600 dark:text-stone-400">
          Un hábito, más peso o lo que quieras lograr.
        </span>
      </span>
    </RouterLink>
  </section>
  <!-- Reserva el lugar para que lo de abajo no salte al cargar. -->
  <div v-else-if="!failed" class="h-21 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800" />
</template>
