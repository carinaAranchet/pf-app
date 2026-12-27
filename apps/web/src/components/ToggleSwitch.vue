<script setup lang="ts">
defineProps<{ checked: boolean; label: string; disabled?: boolean }>()
defineEmits<{ toggle: [] }>()
</script>

<template>
  <button
    type="button"
    role="switch"
    :aria-checked="checked"
    :aria-label="label"
    :disabled="disabled"
    class="flex h-12 w-14 shrink-0 items-center justify-center rounded-xl disabled:opacity-60"
    @click="$emit('toggle')"
  >
    <span
      class="flex h-7 w-12 items-center rounded-full p-0.5 transition-colors"
      :class="checked ? 'bg-brand-600' : 'bg-stone-400 dark:bg-stone-600'"
    >
      <span
        class="size-6 rounded-full bg-white shadow transition-transform"
        :class="checked ? 'translate-x-5' : ''"
      />
    </span>
  </button>
</template>
