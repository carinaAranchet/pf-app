<script setup lang="ts">
import BaseButton from './BaseButton.vue'

defineProps<{ message: string }>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <div class="flex flex-col items-center gap-3 px-5 py-10 text-center" role="alert">
    <p class="text-stone-600 dark:text-stone-400">{{ message }}</p>
    <BaseButton variant="secondary" @click="$emit('retry')">Reintentar</BaseButton>
  </div>
</template>
