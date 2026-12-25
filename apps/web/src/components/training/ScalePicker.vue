<script setup lang="ts">
/** Escala visual con botones grandes (RPE, dolor, fatiga). Tocar el valor elegido lo borra. */
const props = defineProps<{
  label: string
  min: number
  /** Texto de los extremos, para que se entienda sin conocer la escala. */
  low: string
  high: string
}>()
const model = defineModel<number | null>({ required: true })

const values = Array.from({ length: 11 - props.min }, (_, i) => i + props.min)
const color = (n: number) =>
  n >= 7
    ? 'border-red-600 bg-red-600 text-white'
    : n >= 4
      ? 'border-amber-400 bg-amber-400 text-stone-950'
      : 'border-brand-600 bg-brand-600 text-white'
</script>

<template>
  <div>
    <div
      class="grid gap-1.5"
      :class="min === 0 ? 'grid-cols-6' : 'grid-cols-5'"
      role="group"
      :aria-label="`${label}, de ${min} (${low}) a 10 (${high})`"
    >
      <button
        v-for="n in values"
        :key="n"
        type="button"
        :aria-pressed="model === n"
        class="min-h-12 rounded-xl border text-lg font-semibold transition-colors"
        :class="
          model === n
            ? color(n)
            : 'border-stone-300 bg-white hover:border-stone-400 dark:border-stone-700 dark:bg-stone-900'
        "
        @click="model = model === n ? null : n"
      >
        {{ n }}
      </button>
    </div>
    <div class="mt-1.5 flex justify-between text-xs text-stone-600 dark:text-stone-400">
      <span>{{ min }}: {{ low }}</span>
      <span>10: {{ high }}</span>
    </div>
  </div>
</template>
