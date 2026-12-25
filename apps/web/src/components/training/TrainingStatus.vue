<script setup lang="ts">
import { ChevronRight, CloudOff, Timer } from 'lucide-vue-next'
import { computed, onMounted } from 'vue'
import { useTrainingStore } from '@/stores/training'

/** Entrenamiento en curso y sesiones que faltan enviar. No muestra nada si no hay novedades. */
const training = useTrainingStore()
onMounted(() => void training.init().catch(() => {}))

const rejected = computed(() => training.pending.find((s) => s.syncError)?.syncError)
</script>

<template>
  <div v-if="training.active || training.pending.length" class="flex flex-col gap-2">
    <RouterLink
      v-if="training.active"
      to="/entrenamiento"
      class="flex items-center gap-4 rounded-2xl bg-brand-600 p-5 text-white shadow-sm transition-colors hover:bg-brand-700"
    >
      <Timer class="size-7 shrink-0" aria-hidden="true" />
      <div class="min-w-0 flex-1">
        <p class="font-semibold">Continuar entrenamiento</p>
        <p class="text-sm text-brand-50">{{ training.active.dayName }}</p>
      </div>
      <ChevronRight class="size-5 shrink-0" aria-hidden="true" />
    </RouterLink>
    <p
      v-if="training.pending.length"
      class="flex items-center gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100"
      role="status"
    >
      <CloudOff class="size-5 shrink-0" aria-hidden="true" />
      <span>
        {{
          training.pending.length === 1
            ? 'Un entrenamiento está guardado solo en este dispositivo.'
            : `${training.pending.length} entrenamientos están guardados solo en este dispositivo.`
        }}
        {{ rejected ?? 'Lo enviamos cuando haya conexión.' }}
      </span>
    </p>
  </div>
</template>
