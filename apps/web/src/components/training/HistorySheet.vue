<script setup lang="ts">
import type { ExerciseLog, ExerciseSummary } from '@pf/shared'
import { onMounted, ref } from 'vue'
import BottomSheet from '@/components/BottomSheet.vue'
import ErrorRetry from '@/components/ErrorRetry.vue'
import { ApiError, cachedGet } from '@/lib/api'
import { formatSet } from '@/lib/workout'

/** Historial de cargas del ejercicio (RF-034). */
const props = defineProps<{ exercise: ExerciseSummary }>()
defineEmits<{ close: [] }>()

const history = ref<ExerciseLog[] | null>(null)
const error = ref('')

async function load() {
  error.value = ''
  try {
    const path = `/v1/exercises/${props.exercise.id}/history`
    history.value = (await cachedGet<{ history: ExerciseLog[] }>(path)).history
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'No pudimos cargar el historial.'
  }
}
onMounted(load)

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' })
</script>

<template>
  <BottomSheet :title="`Tus cargas en ${exercise.name}`" @close="$emit('close')">
    <ErrorRetry v-if="error" :message="error" @retry="load" />
    <div
      v-else-if="!history"
      class="h-16 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800"
    />
    <p v-else-if="!history.length" class="py-6 text-center text-stone-600 dark:text-stone-400">
      Es la primera vez que lo registrás.
    </p>
    <ul v-else class="flex flex-col divide-y divide-stone-200 dark:divide-stone-800">
      <li v-for="(log, i) in history" :key="i" class="py-3">
        <p class="text-sm text-stone-600 dark:text-stone-400">
          {{ formatDate(log.date) }}
          <template v-if="log.rpe"> · esfuerzo {{ log.rpe }}/10</template>
          <template v-if="log.pain"> · dolor {{ log.pain }}/10</template>
        </p>
        <p class="font-semibold">{{ log.sets.map(formatSet).join(' · ') }}</p>
      </li>
    </ul>
  </BottomSheet>
</template>
