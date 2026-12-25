<script setup lang="ts">
import { formatSeconds, ROUTINE_BLOCK_LABELS, ROUTINE_BLOCKS } from '@pf/shared'
import { ArrowDown, ArrowUp, Replace, Trash2 } from 'lucide-vue-next'
import { computed, useId } from 'vue'
import AlertBox from '@/components/AlertBox.vue'
import BaseButton from '@/components/BaseButton.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import ChipButton from '@/components/ChipButton.vue'
import NumberStepper from '@/components/NumberStepper.vue'
import type { DraftItem } from '@/lib/routine-draft'

/** Configuración de un ejercicio (RF-021). Los cambios se aplican al borrador al instante. */
defineProps<{ canMoveUp: boolean; canMoveDown: boolean }>()
const item = defineModel<DraftItem>({ required: true })
defineEmits<{ close: []; replace: []; remove: []; move: [delta: number] }>()
const notesId = useId()

function patch(values: Partial<DraftItem>) {
  item.value = { ...item.value, ...values }
}
const strict = computed(() => item.value.exercise.conflicts.some((c) => c.severity === 'estricta'))
const byTime = computed(() => item.value.durationSeconds !== null)

function setByTime(value: boolean) {
  if (value === byTime.value) return
  patch(
    value
      ? { durationSeconds: 30, repsMin: null, repsMax: null }
      : { durationSeconds: null, repsMin: 8, repsMax: 12 },
  )
}
// Si el rango queda invertido, el otro extremo acompaña al que se cambió.
const setRepsMin = (min: number | null) =>
  patch({ repsMin: min, repsMax: Math.max(min ?? 1, item.value.repsMax ?? 1) })
const setRepsMax = (max: number | null) =>
  patch({ repsMax: max, repsMin: Math.min(max ?? 1, item.value.repsMin ?? 1) })

const actionClass =
  'flex min-h-12 items-center justify-center gap-2 rounded-xl bg-stone-200 px-3 font-medium transition-colors hover:bg-stone-300 disabled:opacity-40 dark:bg-stone-800 dark:hover:bg-stone-700'
</script>

<template>
  <BottomSheet :title="item.exercise.name" @close="$emit('close')">
    <div class="flex flex-col gap-5 pt-1">
      <AlertBox
        v-if="item.exercise.conflicts.length"
        :tone="strict ? 'danger' : 'warning'"
        :title="strict ? 'No recomendado para vos' : 'Hacelo con precaución'"
      >
        Puede no ser compatible con tus restricciones. Tocá “Sustituir” para ver alternativas.
      </AlertBox>

      <NumberStepper
        label="Series"
        :min="1"
        :max="20"
        :model-value="item.sets"
        @update:model-value="patch({ sets: $event ?? 1 })"
      />

      <div class="flex gap-2" role="radiogroup" aria-label="Cómo se mide">
        <ChipButton class="flex-1" :selected="!byTime" @click="setByTime(false)">
          Repeticiones
        </ChipButton>
        <ChipButton class="flex-1" :selected="byTime" @click="setByTime(true)">Tiempo</ChipButton>
      </div>

      <NumberStepper
        v-if="byTime"
        label="Segundos por serie"
        :min="5"
        :max="7200"
        :step="(item.durationSeconds ?? 0) >= 300 ? 60 : 5"
        :hint="formatSeconds(item.durationSeconds ?? 0)"
        :model-value="item.durationSeconds"
        @update:model-value="patch({ durationSeconds: $event })"
      />
      <div v-else class="grid grid-cols-2 gap-3">
        <NumberStepper
          label="Mínimo"
          :min="1"
          :max="100"
          :model-value="item.repsMin"
          @update:model-value="setRepsMin"
        />
        <NumberStepper
          label="Máximo"
          :min="1"
          :max="100"
          :model-value="item.repsMax"
          @update:model-value="setRepsMax"
        />
      </div>

      <div class="grid grid-cols-2 gap-3">
        <NumberStepper
          label="Peso (kg)"
          :min="0"
          :max="500"
          :step="2.5"
          optional
          decimals
          hint="Opcional"
          :model-value="item.weightKg"
          @update:model-value="patch({ weightKg: $event })"
        />
        <NumberStepper
          label="Descanso (s)"
          :min="0"
          :max="600"
          :step="15"
          :hint="item.restSeconds ? formatSeconds(item.restSeconds) : 'Sin descanso'"
          :model-value="item.restSeconds"
          @update:model-value="patch({ restSeconds: $event ?? 0 })"
        />
      </div>

      <div>
        <p class="mb-1.5 text-sm font-medium text-stone-700 dark:text-stone-300">Bloque</p>
        <div class="flex flex-wrap gap-2" role="radiogroup" aria-label="Bloque">
          <ChipButton
            v-for="b in ROUTINE_BLOCKS"
            :key="b"
            :selected="item.block === b"
            @click="patch({ block: b })"
          >
            {{ ROUTINE_BLOCK_LABELS[b] }}
          </ChipButton>
        </div>
      </div>

      <div>
        <label
          :for="notesId"
          class="mb-1.5 block text-sm font-medium text-stone-700 dark:text-stone-300"
        >
          Notas
        </label>
        <textarea
          :id="notesId"
          :value="item.notes ?? ''"
          rows="2"
          maxlength="300"
          placeholder="Por ejemplo: bajar lento"
          class="w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-base focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-stone-700 dark:bg-stone-900"
          @input="patch({ notes: ($event.target as HTMLTextAreaElement).value || null })"
        />
      </div>

      <div class="grid grid-cols-2 gap-2">
        <button
          type="button"
          :class="actionClass"
          :disabled="!canMoveUp"
          @click="$emit('move', -1)"
        >
          <ArrowUp class="size-5" aria-hidden="true" /> Subir
        </button>
        <button
          type="button"
          :class="actionClass"
          :disabled="!canMoveDown"
          @click="$emit('move', 1)"
        >
          <ArrowDown class="size-5" aria-hidden="true" /> Bajar
        </button>
        <button type="button" :class="actionClass" @click="$emit('replace')">
          <Replace class="size-5" aria-hidden="true" /> Sustituir
        </button>
        <button
          type="button"
          :class="[actionClass, 'text-red-700 dark:text-red-300']"
          @click="$emit('remove')"
        >
          <Trash2 class="size-5" aria-hidden="true" /> Quitar
        </button>
      </div>
    </div>
    <template #footer>
      <BaseButton block @click="$emit('close')">Listo</BaseButton>
    </template>
  </BottomSheet>
</template>
