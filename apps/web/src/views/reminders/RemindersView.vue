<script setup lang="ts">
import { addDays, formatDays, type Reminder, type ReminderSettings } from '@pf/shared'
import { AlarmClock, Plus } from 'lucide-vue-next'
import { computed, onMounted, ref, watch } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import EmptyState from '@/components/EmptyState.vue'
import ErrorRetry from '@/components/ErrorRetry.vue'
import FormError from '@/components/FormError.vue'
import PushCard from '@/components/reminders/PushCard.vue'
import ReminderSheet from '@/components/reminders/ReminderSheet.vue'
import SubPageHeader from '@/components/SubPageHeader.vue'
import TextField from '@/components/TextField.vue'
import ToggleSwitch from '@/components/ToggleSwitch.vue'
import { useAction } from '@/composables/useAction'
import { useToday } from '@/composables/useToday'
import { formatDay } from '@/lib/format'
import { useRemindersStore } from '@/stores/reminders'

const store = useRemindersStore()
const today = useToday()
const loading = useAction()
const { busy, error, run } = useAction()
/** Recordatorio abierto: null si es nuevo. */
const editing = ref<{ reminder: Reminder | null } | null>(null)

const load = () => loading.run(store.load)
onMounted(load)

const settings = computed(() => store.data?.settings)
const paused = computed(
  () => !!settings.value?.pausedUntil && settings.value.pausedUntil >= today.value,
)
const update = (change: Partial<ReminderSettings>) =>
  run(() => store.saveSettings({ ...settings.value!, ...change }))

const PAUSES = [
  { label: 'Hoy', days: 0 },
  { label: '3 días', days: 2 },
  { label: '1 semana', days: 6 },
  { label: '2 semanas', days: 13 },
]

const quiet = ref({ start: '22:00', end: '08:00' })
watch(
  settings,
  (s) => {
    if (s?.quietStart && s.quietEnd) quiet.value = { start: s.quietStart, end: s.quietEnd }
  },
  { immediate: true },
)
const quietChanged = computed(
  () =>
    !!settings.value?.quietStart &&
    (quiet.value.start !== settings.value.quietStart ||
      quiet.value.end !== settings.value.quietEnd),
)
function saveQuiet() {
  const { start, end } = quiet.value
  if (!start || !end || start === end) {
    error.value = 'Elegí desde y hasta qué hora.'
    return
  }
  void update({ quietStart: start, quietEnd: end })
}
</script>

<template>
  <SubPageHeader title="Recordatorios" subtitle="Vos elegís qué, cuándo y cuánto." back="/perfil" />
  <div class="flex flex-col gap-4 px-5 pb-8">
    <ErrorRetry
      v-if="loading.error.value && !store.data"
      :message="loading.error.value"
      @retry="load"
    />
    <div
      v-else-if="!store.data || !settings"
      class="h-64 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800"
    />
    <template v-else>
      <PushCard v-if="store.data.pushKey" :push-key="store.data.pushKey" />

      <BaseButton block @click="editing = { reminder: null }">
        <Plus class="size-5" aria-hidden="true" /> Nuevo recordatorio
      </BaseButton>
      <EmptyState
        v-if="!store.data.reminders.length"
        class="mx-0!"
        :icon="AlarmClock"
        title="No tenés recordatorios"
        description="Creá uno para entrenar, tomar agua o lo que quieras."
      />
      <ul
        v-else
        aria-label="Tus recordatorios"
        class="divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white shadow-sm dark:divide-stone-800 dark:bg-stone-900"
      >
        <li v-for="r in store.data.reminders" :key="r.id" class="flex items-center pr-3">
          <button
            type="button"
            class="min-h-16 min-w-0 flex-1 px-4 py-3 text-left"
            @click="editing = { reminder: r }"
          >
            <span class="sr-only">Editar</span>
            <span class="block font-semibold wrap-anywhere">{{ r.title }}</span>
            <span class="block text-sm text-stone-600 dark:text-stone-400">
              {{ r.time }} · {{ formatDays(r.days) }}
            </span>
          </button>
          <ToggleSwitch
            :checked="r.enabled"
            :label="r.title"
            :disabled="busy"
            @toggle="run(() => store.toggle(r))"
          />
        </li>
      </ul>

      <template v-if="store.data.reminders.length">
        <section
          aria-labelledby="pause-title"
          class="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900"
        >
          <h2 id="pause-title" class="font-semibold">Descanso</h2>
          <template v-if="paused">
            <p class="mt-1 mb-3 text-stone-700 dark:text-stone-300">
              Sin recordatorios hasta el
              {{ formatDay(settings.pausedUntil!, { day: 'numeric', month: 'long' }) }} inclusive.
            </p>
            <BaseButton
              variant="secondary"
              block
              :loading="busy"
              @click="update({ pausedUntil: null })"
            >
              Volver a recibirlos
            </BaseButton>
          </template>
          <template v-else>
            <p class="mt-1 mb-3 text-sm text-stone-600 dark:text-stone-400">
              Pausá todos los recordatorios por un tiempo.
            </p>
            <div class="flex flex-wrap gap-2" role="group" aria-label="Pausar por">
              <BaseButton
                v-for="p in PAUSES"
                :key="p.days"
                variant="secondary"
                :disabled="busy"
                @click="update({ pausedUntil: addDays(today, p.days) })"
              >
                {{ p.label }}
              </BaseButton>
            </div>
          </template>
        </section>

        <section
          aria-labelledby="quiet-title"
          class="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900"
        >
          <div class="flex items-center gap-3">
            <div class="flex-1">
              <h2 id="quiet-title" class="font-semibold">Horario de silencio</h2>
              <p class="text-sm text-stone-600 dark:text-stone-400">
                Los recordatorios de esas horas no se envían.
              </p>
            </div>
            <ToggleSwitch
              :checked="!!settings.quietStart"
              label="Horario de silencio"
              :disabled="busy"
              @toggle="
                settings.quietStart ? update({ quietStart: null, quietEnd: null }) : saveQuiet()
              "
            />
          </div>
          <template v-if="settings.quietStart">
            <div class="mt-3 grid grid-cols-2 gap-3">
              <TextField v-model="quiet.start" type="time" label="Desde" />
              <TextField v-model="quiet.end" type="time" label="Hasta" />
            </div>
            <BaseButton v-if="quietChanged" class="mt-3" block :loading="busy" @click="saveQuiet">
              Guardar horario
            </BaseButton>
          </template>
        </section>
      </template>
      <FormError :message="error" />
    </template>
  </div>

  <ReminderSheet v-if="editing" :reminder="editing.reminder ?? undefined" @close="editing = null" />
</template>
