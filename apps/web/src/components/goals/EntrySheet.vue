<script setup lang="ts">
import type { Goal } from '@pf/shared'
import { computed, ref, useId } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import FormError from '@/components/FormError.vue'
import TextField from '@/components/TextField.vue'
import { useAction } from '@/composables/useAction'
import { toNumber } from '@/lib/format'
import { useGoalsStore } from '@/stores/goals'

/** Anota el avance de un objetivo que no se calcula solo. */
const props = defineProps<{ goal: Goal; today: string }>()
const emit = defineEmits<{ close: [] }>()
const store = useGoalsStore()
const { busy, error, run } = useAction()
const id = useId()
const value = ref('')
const date = ref(props.today)
const replaces = computed(() => props.goal.history.some((p) => p.date === date.value))

async function save() {
  const number = toNumber(value.value)
  if (number === null || !(number >= 0 && number <= 100_000)) {
    error.value = 'Escribí un número válido.'
    return
  }
  if (!date.value || date.value > props.today) {
    error.value = 'Elegí una fecha que no sea futura.'
    return
  }
  if (await run(() => store.saveEntry(props.goal.id, date.value, number))) emit('close')
}
</script>

<template>
  <BottomSheet title="Anotar avance" @close="$emit('close')">
    <form :id="id" class="flex flex-col gap-4" novalidate @submit.prevent="save">
      <TextField
        v-model="value"
        :label="`¿En cuánto vas? (${goal.unit})`"
        hint="El total hasta ahora, no lo que sumaste."
        inputmode="decimal"
      />
      <TextField v-model="date" type="date" label="Fecha" :max="today" />
      <p v-if="replaces" class="text-sm text-stone-600 dark:text-stone-400">
        Reemplaza lo que anotaste ese día.
      </p>
      <FormError :message="error" />
    </form>
    <template #footer>
      <BaseButton type="submit" :form="id" block :loading="busy">Guardar</BaseButton>
    </template>
  </BottomSheet>
</template>
