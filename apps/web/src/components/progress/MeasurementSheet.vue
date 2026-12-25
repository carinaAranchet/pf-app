<script setup lang="ts">
import {
  MEASUREMENTS,
  saveMeasurementSchema,
  type Measurement,
  type MeasurementKey,
  type SaveMeasurementInput,
} from '@pf/shared'
import { ref, useId, watch } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import TextField from '@/components/TextField.vue'
import { api, ApiError } from '@/lib/api'
import { toNumber } from '@/lib/format'

/** Carga o corrige las medidas de un día. */
const props = defineProps<{ date: string; today: string; existing: Measurement[] }>()
const emit = defineEmits<{ close: []; saved: [] }>()

const id = useId()
const date = ref(props.date)
const values = ref({} as Record<MeasurementKey, string>)
const errors = ref<Record<string, string>>({})
const error = ref('')
const saving = ref(false)

// Al elegir un día que ya tiene medidas se muestran, para corregirlas sin pisar las demás.
watch(
  date,
  (day, previous) => {
    const saved = props.existing.find((m) => m.date === day)
    const hadSaved = props.existing.some((m) => m.date === previous)
    if (previous !== undefined && !saved && !hadSaved) return
    values.value = Object.fromEntries(
      MEASUREMENTS.map(({ key }) => [key, saved?.[key]?.toString().replace('.', ',') ?? '']),
    ) as Record<MeasurementKey, string>
  },
  { immediate: true },
)

async function save() {
  errors.value = {}
  error.value = ''
  if (!date.value || date.value > props.today) {
    error.value = 'Elegí una fecha que no sea futura.'
    return
  }
  const input = Object.fromEntries(
    MEASUREMENTS.map(({ key }) => [key, toNumber(values.value[key])]),
  ) as SaveMeasurementInput
  for (const { key, min, max, unit } of MEASUREMENTS) {
    const value = input[key]
    if (value !== null && !(value >= min && value <= max)) {
      errors.value[key] = `Entre ${min} y ${max} ${unit}.`
    }
  }
  if (Object.keys(errors.value).length) return
  const parsed = saveMeasurementSchema.safeParse(input)
  if (!parsed.success) {
    error.value = parsed.error.issues[0]!.message
    return
  }
  saving.value = true
  try {
    await api<void>(`/v1/measurements/${date.value}`, {
      method: 'PUT',
      body: JSON.stringify(parsed.data),
    })
    emit('saved')
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'No pudimos guardar. Probá de nuevo.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <BottomSheet title="Peso y medidas" @close="$emit('close')">
    <form :id="id" class="flex flex-col gap-4" novalidate @submit.prevent="save">
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-medium text-stone-700 dark:text-stone-300">Fecha</span>
        <input
          v-model="date"
          type="date"
          :max="today"
          required
          class="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-base focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-stone-700 dark:bg-stone-900"
        />
      </label>
      <div class="grid grid-cols-2 gap-3">
        <TextField
          v-for="m in MEASUREMENTS"
          :key="m.key"
          v-model="values[m.key]"
          :label="m.label"
          :suffix="m.unit"
          inputmode="decimal"
          :error="errors[m.key]"
        />
      </div>
      <p class="text-sm text-stone-600 dark:text-stone-400">Completá solo las que quieras.</p>
      <p
        v-if="error"
        class="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
        role="alert"
      >
        {{ error }}
      </p>
    </form>
    <template #footer>
      <BaseButton type="submit" :form="id" block :loading="saving">Guardar</BaseButton>
    </template>
  </BottomSheet>
</template>
