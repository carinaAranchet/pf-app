<script setup lang="ts">
import { Smartphone, X } from 'lucide-vue-next'
import { ref } from 'vue'
import { dismissInstall, shouldSuggestInstall } from '@/lib/install'

/** Invita a instalar la app en iPhone, que no lo ofrece por su cuenta. */
const visible = ref(shouldSuggestInstall())

function dismiss() {
  dismissInstall()
  visible.value = false
}
</script>

<template>
  <div
    v-if="visible"
    class="flex items-center rounded-2xl bg-white shadow-sm ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800"
  >
    <RouterLink to="/instalar" class="flex min-w-0 flex-1 items-center gap-4 py-4 pl-5">
      <Smartphone class="size-7 shrink-0 text-brand-600 dark:text-brand-400" aria-hidden="true" />
      <span>
        <span class="block font-semibold">Instalá la app en tu iPhone</span>
        <span class="block text-sm text-stone-600 dark:text-stone-400"
          >Mirá cómo, paso a paso.</span
        >
      </span>
    </RouterLink>
    <button
      type="button"
      aria-label="No mostrar más"
      class="flex size-12 shrink-0 items-center justify-center text-stone-500 dark:text-stone-400"
      @click="dismiss"
    >
      <X class="size-5" aria-hidden="true" />
    </button>
  </div>
</template>
