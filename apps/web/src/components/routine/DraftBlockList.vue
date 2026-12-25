<script setup lang="ts">
import { formatPlan } from '@pf/shared'
import { ChevronRight, GripVertical } from 'lucide-vue-next'
import { nextTick, ref } from 'vue'
import ConflictBadge from '@/components/exercise/ConflictBadge.vue'
import { useSortable } from '@/composables/useSortable'
import type { DraftItem } from '@/lib/routine-draft'

/** Ejercicios de un bloque: se reordenan arrastrando o con las flechas del teclado. */
defineProps<{ items: DraftItem[]; label: string }>()
const emit = defineEmits<{ move: [from: number, to: number]; open: [key: string] }>()

const list = ref<HTMLElement | null>(null)
useSortable(list, (from, to) => emit('move', from, to))

/** Al reordenar, el navegador puede perder el foco: se devuelve para poder seguir moviendo. */
async function moveWithKeyboard(event: KeyboardEvent, from: number, to: number) {
  const handle = event.currentTarget as HTMLElement
  emit('move', from, to)
  await nextTick()
  handle.focus()
}
</script>

<template>
  <ul ref="list" class="flex flex-col gap-2" :aria-label="label">
    <li
      v-for="(item, i) in items"
      :key="item.key"
      class="flex items-stretch rounded-2xl bg-white shadow-sm dark:bg-stone-900"
    >
      <button
        type="button"
        data-drag-handle
        class="flex w-12 shrink-0 cursor-grab touch-none items-center justify-center rounded-l-2xl text-stone-400"
        :aria-label="`Reordenar ${item.exercise.name}, posición ${i + 1} de ${items.length}. Usá las flechas arriba y abajo.`"
        @keydown.up.prevent="moveWithKeyboard($event, i, i - 1)"
        @keydown.down.prevent="moveWithKeyboard($event, i, i + 1)"
      >
        <GripVertical class="size-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="flex min-h-16 min-w-0 flex-1 items-center gap-2 rounded-r-2xl py-3 pr-3 text-left hover:bg-stone-50 dark:hover:bg-stone-800"
        @click="emit('open', item.key)"
      >
        <span class="min-w-0 flex-1">
          <span class="block font-semibold">{{ item.exercise.name }}</span>
          <span class="block text-sm text-stone-600 dark:text-stone-400">
            {{ formatPlan(item) }}
          </span>
          <ConflictBadge class="mt-1" :conflicts="item.exercise.conflicts" />
        </span>
        <ChevronRight class="size-5 shrink-0 text-stone-400" aria-hidden="true" />
      </button>
    </li>
  </ul>
</template>
