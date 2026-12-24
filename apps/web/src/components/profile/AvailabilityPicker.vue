<script setup lang="ts">
import { SESSION_MINUTES } from '@pf/shared'
import ChipButton from '@/components/ChipButton.vue'

const days = defineModel<number | null>('days', { required: true })
const minutes = defineModel<number | null>('minutes', { required: true })
</script>

<template>
  <div class="flex flex-col gap-6">
    <fieldset>
      <legend class="mb-3 font-semibold">¿Cuántos días por semana podés entrenar?</legend>
      <div role="radiogroup" class="grid grid-cols-7 gap-1.5">
        <button
          v-for="d in 7"
          :key="d"
          type="button"
          role="radio"
          :aria-checked="days === d"
          :aria-label="`${d} ${d === 1 ? 'día' : 'días'}`"
          class="flex aspect-square min-h-11 items-center justify-center rounded-xl border-2 text-lg font-bold transition-colors"
          :class="
            days === d
              ? 'border-brand-600 bg-brand-600 text-white dark:border-brand-400 dark:bg-brand-400 dark:text-stone-950'
              : 'border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900'
          "
          @click="days = d"
        >
          {{ d }}
        </button>
      </div>
      <p v-if="days" class="mt-2 text-sm text-stone-600 dark:text-stone-400">
        {{ days }} {{ days === 1 ? 'día' : 'días' }} por semana
      </p>
    </fieldset>

    <fieldset>
      <legend class="mb-3 font-semibold">¿Cuánto tiempo tenés por sesión?</legend>
      <div role="radiogroup" class="flex flex-wrap gap-2">
        <ChipButton
          v-for="m in SESSION_MINUTES"
          :key="m"
          :selected="minutes === m"
          @click="minutes = m"
        >
          {{ m === 90 ? '90 min o más' : `${m} min` }}
        </ChipButton>
      </div>
    </fieldset>
  </div>
</template>
