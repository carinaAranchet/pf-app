<script setup lang="ts">
import { NUTRITION_LIMITS } from '@pf/shared'
import { Droplet, Minus, Plus } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { api, ApiError } from '@/lib/api'
import { formatNumber } from '@/lib/format'

/** Agua del día. Suma al instante y guarda el total: varios toques seguidos no se pisan. */
const props = defineProps<{ date: string; initial: number }>()
const emit = defineEmits<{ saved: [ml: number] }>()

const ml = ref(props.initial)
const error = ref('')
let saved = props.initial
let saving = false

async function sync() {
  if (saving) return
  saving = true
  error.value = ''
  try {
    while (saved !== ml.value) {
      const total = ml.value
      await api<void>(`/v1/water/${props.date}`, {
        method: 'PUT',
        body: JSON.stringify({ ml: total }),
      })
      saved = total
    }
    emit('saved', saved)
  } catch (e) {
    ml.value = saved
    error.value = e instanceof ApiError ? e.message : 'No pudimos guardar. Probá de nuevo.'
  } finally {
    saving = false
  }
}
function add(amount: number) {
  ml.value = Math.min(NUTRITION_LIMITS.waterMl, Math.max(0, ml.value + amount))
  void sync()
}
const total = computed(() =>
  ml.value < 1000 ? `${ml.value} ml` : `${formatNumber(ml.value / 1000)} l`,
)
const buttonClass =
  'flex min-h-12 flex-1 items-center justify-center gap-1 rounded-xl bg-stone-100 font-semibold transition-colors hover:bg-stone-200 disabled:opacity-40 dark:bg-stone-800 dark:hover:bg-stone-700'
</script>

<template>
  <section
    aria-labelledby="water-title"
    class="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900"
  >
    <div class="mb-4 flex items-center gap-3">
      <Droplet class="size-7 text-sky-600 dark:text-sky-400" aria-hidden="true" />
      <h2 id="water-title" class="flex-1 font-semibold">Agua</h2>
      <p class="text-xl font-bold" aria-live="polite">{{ total }}</p>
    </div>
    <div class="flex gap-2">
      <button
        type="button"
        class="max-w-14"
        :class="buttonClass"
        :disabled="ml === 0"
        aria-label="Restar un vaso"
        @click="add(-200)"
      >
        <Minus class="size-5" aria-hidden="true" />
      </button>
      <button type="button" :class="buttonClass" @click="add(200)">
        <Plus class="size-5" aria-hidden="true" /> Vaso
      </button>
      <button type="button" :class="buttonClass" @click="add(500)">
        <Plus class="size-5" aria-hidden="true" /> Botella
      </button>
    </div>
    <p class="mt-2 text-sm text-stone-600 dark:text-stone-400">
      Un vaso son 200 ml; una botella, 500 ml.
    </p>
    <p v-if="error" class="mt-2 text-sm text-red-700 dark:text-red-300" role="alert">{{ error }}</p>
  </section>
</template>
