<script setup lang="ts">
import {
  estimateDayMinutes,
  nextRoutineDay,
  type RoutineDetail,
  type SessionSummary,
} from '@pf/shared'
import { CircleCheck, Play, TriangleAlert } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import BaseButton from '@/components/BaseButton.vue'
import { localDay } from '@/lib/format'
import { useTrainingStore } from '@/stores/training'

/** Próximo día de la rutina, para empezarlo con un toque (RF-091, RF-092). */
const props = defineProps<{ routine: RoutineDetail; sessions: SessionSummary[]; today: string }>()

const training = useTrainingStore()
const router = useRouter()
const starting = ref(false)

const day = computed(() => nextRoutineDay(props.routine, props.sessions))
const trainedToday = computed(() =>
  props.sessions.some((s) => localDay(s.startedAt) === props.today),
)
const conflicts = computed(
  () => day.value?.items.filter((i) => i.exercise.conflicts.length).length ?? 0,
)

async function start() {
  if (!day.value || starting.value) return
  starting.value = true
  try {
    await training.start(props.routine, day.value)
    await router.push('/entrenamiento')
  } finally {
    starting.value = false
  }
}
</script>

<template>
  <div
    class="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800"
  >
    <p
      v-if="trainedToday"
      class="mb-3 flex items-center gap-2 font-medium text-brand-700 dark:text-brand-300"
    >
      <CircleCheck class="size-5" aria-hidden="true" /> Ya entrenaste hoy
    </p>
    <template v-if="day">
      <p class="text-sm text-stone-600 dark:text-stone-400">
        {{ trainedToday ? 'La próxima te toca' : 'Hoy te toca' }}
      </p>
      <p class="text-xl font-bold">{{ day.name }}</p>
      <p class="text-stone-600 dark:text-stone-400">
        {{ day.items.length }} {{ day.items.length === 1 ? 'ejercicio' : 'ejercicios' }} · unos
        {{ estimateDayMinutes(day.items) }} min
      </p>
      <p
        v-if="conflicts"
        class="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100"
      >
        <TriangleAlert class="size-5 shrink-0" aria-hidden="true" />
        {{
          conflicts === 1
            ? 'Un ejercicio puede no ser compatible'
            : `${conflicts} ejercicios pueden no ser compatibles`
        }}
        con tus restricciones. Revisalo en la rutina.
      </p>
      <BaseButton
        v-if="!training.active"
        class="mt-4"
        block
        :variant="trainedToday ? 'secondary' : 'primary'"
        :loading="starting"
        @click="start"
      >
        <Play class="size-5" aria-hidden="true" /> Empezar {{ day.name }}
      </BaseButton>
    </template>
    <p v-else class="text-stone-600 dark:text-stone-400">
      Tu rutina todavía no tiene ejercicios. Agregalos para empezar a entrenar.
    </p>
    <RouterLink
      :to="`/rutinas/${routine.id}`"
      class="mt-2 -mb-2 flex min-h-12 items-center justify-center text-center font-medium text-brand-700 dark:text-brand-300"
    >
      Ver {{ routine.name }}
    </RouterLink>
  </div>
</template>
