<script setup lang="ts">
import type { SessionSummary } from '@pf/shared'
import { CircleCheck, CloudOff } from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { formatKg } from '@/lib/format'
import {
  formatClock,
  formatSet,
  previousSession,
  summarize,
  type LocalSession,
} from '@/lib/workout'
import { useTrainingStore } from '@/stores/training'

const id = String(useRoute().params.id)
const router = useRouter()
const training = useTrainingStore()
const session = ref<LocalSession | null>(null)
const previous = ref<SessionSummary | null>(null)

onMounted(async () => {
  const found = await training.getLocal(id).catch(() => undefined)
  if (!found || found.status === 'active') return router.replace('/entrenar')
  session.value = found
  previous.value = previousSession(summarize(found), await training.history().catch(() => []))
})

const summary = computed(() => (session.value ? summarize(session.value) : null))
const exercises = computed(() => session.value?.exercises.filter((e) => e.sets.length) ?? [])
const pending = computed(() => training.pending.find((s) => s.id === id))

const stats = computed(() => {
  const s = summary.value
  if (!s) return []
  const p = previous.value
  const signed = (n: number, text: string) => (n === 0 ? 'igual' : `${n > 0 ? '+' : '−'}${text}`)
  const time = s.durationSeconds - (p?.durationSeconds ?? 0)
  const sets = s.setCount - (p?.setCount ?? 0)
  const volume = Math.round(s.volumeKg) - Math.round(p?.volumeKg ?? 0)
  return [
    {
      label: 'Duración',
      value: formatClock(s.durationSeconds * 1000),
      diff: signed(time, formatClock(Math.abs(time) * 1000)),
    },
    { label: 'Series', value: String(s.setCount), diff: signed(sets, String(Math.abs(sets))) },
    {
      label: 'Volumen',
      value: formatKg(s.volumeKg),
      diff: signed(volume, formatKg(Math.abs(volume))),
    },
  ]
})
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })
</script>

<template>
  <main v-if="session && summary" class="px-5 pt-[calc(env(safe-area-inset-top)+2rem)] pb-8">
    <div class="mb-6 text-center">
      <CircleCheck
        class="mx-auto mb-3 size-14 text-brand-600 dark:text-brand-400"
        aria-hidden="true"
      />
      <h1 class="text-2xl font-bold tracking-tight">¡Entrenamiento terminado!</h1>
      <p class="mt-1 text-stone-600 dark:text-stone-400">
        {{ session.dayName }} · {{ session.routineName }}
      </p>
    </div>

    <dl class="grid grid-cols-3 gap-2">
      <div
        v-for="s in stats"
        :key="s.label"
        class="rounded-2xl bg-white p-3 text-center shadow-sm dark:bg-stone-900"
      >
        <dt class="text-sm text-stone-600 dark:text-stone-400">{{ s.label }}</dt>
        <dd class="text-lg font-bold tabular-nums">{{ s.value }}</dd>
        <dd v-if="previous" class="text-sm text-stone-600 tabular-nums dark:text-stone-400">
          {{ s.diff }}
        </dd>
      </div>
    </dl>
    <p class="mt-2 mb-6 text-center text-sm text-stone-600 dark:text-stone-400">
      {{
        previous
          ? `Comparado con el ${formatDate(previous.startedAt)}`
          : 'Es la primera vez que registrás este día. La próxima vas a ver la comparación.'
      }}
    </p>

    <p
      v-if="pending"
      class="mb-6 flex items-center gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100"
      role="status"
    >
      <CloudOff class="size-5 shrink-0" aria-hidden="true" />
      {{
        pending.syncError ??
        (training.syncing
          ? 'Guardando en tu cuenta…'
          : 'Guardado en este dispositivo. Lo enviamos cuando haya conexión.')
      }}
    </p>

    <ul class="mb-6 flex flex-col divide-y divide-stone-200 dark:divide-stone-800">
      <li v-for="e in exercises" :key="e.id" class="py-3">
        <p class="font-semibold">{{ e.exercise.name }}</p>
        <p class="text-stone-700 dark:text-stone-300">{{ e.sets.map(formatSet).join(' · ') }}</p>
        <p v-if="e.rpe || e.pain" class="text-sm text-stone-600 dark:text-stone-400">
          {{
            [e.rpe && `Esfuerzo ${e.rpe}/10`, e.pain && `Dolor ${e.pain}/10`]
              .filter(Boolean)
              .join(' · ')
          }}
        </p>
      </li>
    </ul>

    <RouterLink
      to="/"
      replace
      class="flex min-h-14 items-center justify-center rounded-xl bg-brand-600 px-5 text-lg font-semibold text-white transition-colors hover:bg-brand-700"
    >
      Listo
    </RouterLink>
  </main>
</template>
