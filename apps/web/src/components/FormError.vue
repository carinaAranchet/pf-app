<script setup lang="ts">
defineProps<{ message: string }>()
</script>

<template>
  <p
    v-if="message"
    class="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
    role="alert"
  >
    {{ message }}
  </p>
</template>
