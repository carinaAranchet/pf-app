<script setup lang="ts">
import { Check } from 'lucide-vue-next'

defineProps<{ label: string; hint?: string; selected: boolean; multiple?: boolean }>()
defineEmits<{ select: [] }>()
</script>

<template>
  <button
    type="button"
    :role="multiple ? 'checkbox' : 'radio'"
    :aria-checked="selected"
    class="flex min-h-16 w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-colors"
    :class="
      selected
        ? 'border-brand-600 bg-brand-50 dark:border-brand-400 dark:bg-brand-950'
        : 'border-stone-200 bg-white hover:border-stone-300 dark:border-stone-800 dark:bg-stone-900'
    "
    @click="$emit('select')"
  >
    <span class="flex-1">
      <span class="block font-semibold">{{ label }}</span>
      <span v-if="hint" class="block text-sm text-stone-600 dark:text-stone-400">{{ hint }}</span>
    </span>
    <span
      class="flex size-6 shrink-0 items-center justify-center border-2 transition-colors"
      :class="[
        multiple ? 'rounded-md' : 'rounded-full',
        selected
          ? 'border-brand-600 bg-brand-600 text-white dark:border-brand-400 dark:bg-brand-400 dark:text-stone-950'
          : 'border-stone-300 dark:border-stone-600',
      ]"
      aria-hidden="true"
    >
      <Check v-if="selected" class="size-4" stroke-width="3" />
    </span>
  </button>
</template>
