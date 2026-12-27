<script setup lang="ts">
import type { ExerciseDetail, ExerciseSummary } from '@pf/shared'
import { onMounted, ref } from 'vue'
import BottomSheet from '@/components/BottomSheet.vue'
import ErrorRetry from '@/components/ErrorRetry.vue'
import ExerciseMedia from '@/components/exercise/ExerciseMedia.vue'
import { ApiError } from '@/lib/api'
import { useCatalogStore } from '@/stores/catalog'

/** Técnica del ejercicio sin salir de la sesión. */
const props = defineProps<{ exercise: ExerciseSummary }>()
defineEmits<{ close: [] }>()

const catalog = useCatalogStore()
const detail = ref<ExerciseDetail | null>(null)
const error = ref('')

async function load() {
  error.value = ''
  try {
    detail.value = await catalog.loadDetail(props.exercise.slug)
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'No pudimos cargar el ejercicio.'
  }
}
onMounted(load)
</script>

<template>
  <BottomSheet :title="exercise.name" @close="$emit('close')">
    <ErrorRetry v-if="error" :message="error" @retry="load" />
    <div
      v-else-if="!detail"
      class="h-40 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800"
    />
    <div v-else class="flex flex-col gap-5">
      <ExerciseMedia :media-key="detail.mediaKey" :name="detail.name" />
      <p v-if="detail.mediaCredit" class="-mt-3 text-xs text-stone-600 dark:text-stone-400">
        {{ detail.mediaCredit }}
      </p>
      <ol class="list-decimal space-y-2 pl-5">
        <li v-for="(step, i) in detail.instructions" :key="i">{{ step }}</li>
      </ol>
      <section>
        <h3 class="mb-2 font-semibold">Errores frecuentes</h3>
        <ul class="list-disc space-y-1 pl-5">
          <li v-for="(m, i) in detail.commonMistakes" :key="i">{{ m }}</li>
        </ul>
      </section>
    </div>
  </BottomSheet>
</template>
