<script setup lang="ts">
defineProps<{ selected: boolean; multiple?: boolean }>()
defineEmits<{ click: [] }>()
</script>

<template>
  <button
    type="button"
    :role="multiple ? 'checkbox' : 'radio'"
    :aria-checked="selected"
    class="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors"
    :class="
      selected
        ? 'border-brand-600 bg-brand-600 text-white dark:border-brand-400 dark:bg-brand-400 dark:text-stone-950'
        : 'border-stone-300 bg-white text-stone-700 hover:border-stone-400 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200'
    "
    @click="$emit('click')"
  >
    <slot />
  </button>
</template>
