<script setup lang="ts">
import { MEAL_TYPE_LABELS, MEAL_TYPES, mealInputSchema, NUTRITION_LIMITS } from '@pf/shared'
import type { Meal, MealType } from '@pf/shared'
import { ref, useId } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import ChipButton from '@/components/ChipButton.vue'
import FormError from '@/components/FormError.vue'
import { useAction } from '@/composables/useAction'
import { api } from '@/lib/api'

const props = defineProps<{ date: string; meal?: Meal }>()
const emit = defineEmits<{ close: []; saved: [] }>()

function typeForNow(): MealType {
  const hour = new Date().getHours()
  if (hour < 11) return 'desayuno'
  if (hour < 16) return 'almuerzo'
  return hour < 20 ? 'merienda' : 'cena'
}

const formId = useId()
const id = props.meal?.id ?? crypto.randomUUID() // fijo: reintentar no la duplica
const type = ref<MealType>(props.meal?.type ?? typeForNow())
const description = ref(props.meal?.description ?? '')
const { busy, error, run } = useAction()

async function save() {
  const parsed = mealInputSchema.safeParse({
    date: props.date,
    type: type.value,
    description: description.value,
  })
  if (!parsed.success) {
    error.value = parsed.error.issues[0]!.message
    return
  }
  const body = JSON.stringify(parsed.data)
  if (await run(() => api<void>(`/v1/meals/${id}`, { method: 'PUT', body }))) emit('saved')
}
async function remove() {
  if (!window.confirm('¿Borrar esta comida?')) return
  if (await run(() => api<void>(`/v1/meals/${id}`, { method: 'DELETE' }))) emit('saved')
}
</script>

<template>
  <BottomSheet :title="meal ? 'Editar comida' : 'Anotar comida'" @close="$emit('close')">
    <form :id="formId" class="flex flex-col gap-4" novalidate @submit.prevent="save">
      <div role="radiogroup" aria-label="Momento del día" class="flex flex-wrap gap-2">
        <ChipButton v-for="t in MEAL_TYPES" :key="t" :selected="type === t" @click="type = t">
          {{ MEAL_TYPE_LABELS[t] }}
        </ChipButton>
      </div>
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-medium text-stone-700 dark:text-stone-300">¿Qué comiste?</span>
        <textarea
          v-model="description"
          rows="3"
          :maxlength="NUTRITION_LIMITS.description"
          placeholder="Ej.: 2 empanadas de carne y ensalada"
          class="rounded-xl border border-stone-300 bg-white px-4 py-3 text-base focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-stone-700 dark:bg-stone-900"
        />
      </label>
      <FormError :message="error" />
      <BaseButton v-if="meal" variant="ghost" :disabled="busy" @click="remove">
        Borrar comida
      </BaseButton>
    </form>
    <template #footer>
      <BaseButton type="submit" :form="formId" block :loading="busy">Guardar</BaseButton>
    </template>
  </BottomSheet>
</template>
