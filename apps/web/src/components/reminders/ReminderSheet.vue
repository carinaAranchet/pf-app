<script setup lang="ts">
import {
  REMINDER_LIMITS,
  REMINDER_TYPE_LABELS,
  REMINDER_TYPES,
  reminderInputSchema,
  WEEKDAYS,
  type Reminder,
  type ReminderType,
} from '@pf/shared'
import { ref, useId } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import ChipButton from '@/components/ChipButton.vue'
import FormError from '@/components/FormError.vue'
import TextField from '@/components/TextField.vue'
import { useAction } from '@/composables/useAction'
import { useRemindersStore } from '@/stores/reminders'

const props = defineProps<{ reminder?: Reminder }>()
const emit = defineEmits<{ close: [] }>()
const store = useRemindersStore()
const { busy, error, run } = useAction()
const formId = useId()

const type = ref<ReminderType>(props.reminder?.type ?? 'entrenamiento')
const title = ref(props.reminder?.title ?? '')
const time = ref(props.reminder?.time ?? '18:00')
const days = ref<number[]>(props.reminder?.days ?? [1, 3, 5])

const toggleDay = (day: number) => {
  days.value = days.value.includes(day) ? days.value.filter((d) => d !== day) : [...days.value, day]
}

async function save() {
  const parsed = reminderInputSchema.safeParse({
    type: type.value,
    // Sin nombre, alcanza con el tipo; "Otro" no dice nada y hay que ponerle uno.
    title: title.value.trim() || (type.value === 'otro' ? '' : REMINDER_TYPE_LABELS[type.value]),
    time: time.value,
    days: days.value,
    enabled: props.reminder?.enabled ?? true,
  })
  if (!parsed.success) {
    error.value = parsed.error.issues[0]!.message
    return
  }
  if (await run(() => store.save(parsed.data, props.reminder?.id))) emit('close')
}
async function remove() {
  if (!window.confirm('¿Borrar este recordatorio?')) return
  if (await run(() => store.remove(props.reminder!.id))) emit('close')
}
</script>

<template>
  <BottomSheet
    :title="reminder ? 'Editar recordatorio' : 'Nuevo recordatorio'"
    @close="$emit('close')"
  >
    <form :id="formId" class="flex flex-col gap-5" novalidate @submit.prevent="save">
      <div role="radiogroup" aria-label="Tipo" class="flex flex-wrap gap-2">
        <ChipButton v-for="t in REMINDER_TYPES" :key="t" :selected="type === t" @click="type = t">
          {{ REMINDER_TYPE_LABELS[t] }}
        </ChipButton>
      </div>
      <TextField
        v-model="title"
        :label="type === 'otro' ? 'Nombre' : 'Nombre (opcional)'"
        :placeholder="type === 'otro' ? 'Ej.: preparar el bolso' : REMINDER_TYPE_LABELS[type]"
        :maxlength="REMINDER_LIMITS.title"
      />
      <TextField v-model="time" type="time" label="Hora" />
      <fieldset>
        <legend class="mb-2 text-sm font-medium text-stone-700 dark:text-stone-300">Días</legend>
        <div class="grid grid-cols-7 gap-1">
          <button
            v-for="d in WEEKDAYS"
            :key="d.value"
            type="button"
            role="checkbox"
            :aria-checked="days.includes(d.value)"
            :aria-label="d.label"
            class="flex min-h-12 items-center justify-center rounded-xl border-2 font-semibold transition-colors"
            :class="
              days.includes(d.value)
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-stone-300 bg-white dark:border-stone-700 dark:bg-stone-900'
            "
            @click="toggleDay(d.value)"
          >
            {{ d.short }}
          </button>
        </div>
      </fieldset>
      <p v-if="type === 'entrenamiento'" class="text-sm text-stone-600 dark:text-stone-400">
        Si ese día ya entrenaste, no te avisamos.
      </p>
      <FormError :message="error" />
      <BaseButton v-if="reminder" variant="ghost" :disabled="busy" @click="remove">
        Borrar recordatorio
      </BaseButton>
    </form>
    <template #footer>
      <BaseButton type="submit" :form="formId" block :loading="busy">Guardar</BaseButton>
    </template>
  </BottomSheet>
</template>
