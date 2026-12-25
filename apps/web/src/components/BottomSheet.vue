<script setup lang="ts">
import { X } from 'lucide-vue-next'
import { onMounted, ref, useId } from 'vue'

/** Diálogo modal desde abajo. Se muestra con v-if; el <dialog> nativo maneja el foco y Escape. */
defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()

const dialog = ref<HTMLDialogElement | null>(null)
const id = useId()
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog
    ref="dialog"
    :aria-labelledby="id"
    class="fixed inset-x-0 top-auto bottom-0 m-0 mx-auto max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-stone-50 text-stone-900 backdrop:bg-black/50 open:flex dark:bg-stone-950 dark:text-stone-100"
    @cancel.prevent="emit('close')"
    @click.self="emit('close')"
  >
    <header class="flex items-center gap-3 px-5 pt-4 pb-2">
      <h2 :id="id" class="flex-1 text-xl font-bold tracking-tight">{{ title }}</h2>
      <button
        type="button"
        class="flex size-11 items-center justify-center rounded-full hover:bg-stone-200 dark:hover:bg-stone-800"
        aria-label="Cerrar"
        @click="emit('close')"
      >
        <X class="size-6" aria-hidden="true" />
      </button>
    </header>
    <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
      <slot />
    </div>
    <footer
      v-if="$slots.footer"
      class="border-t border-stone-200 px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] dark:border-stone-800"
    >
      <slot name="footer" />
    </footer>
  </dialog>
</template>
