<script setup lang="ts">
import { addDays, weekStart, type SessionSummary } from '@pf/shared'
import { Check, ChevronRight } from 'lucide-vue-next'
import { computed } from 'vue'
import { formatDay, formatDuration, formatKg, localDay } from '@/lib/format'

/** Actividad de la semana en curso (RF-094). */
const props = defineProps<{ sessions: SessionSummary[]; today: string; goal: number | null }>()

const days = computed(() => {
  const trained = new Set(props.sessions.map((s) => localDay(s.startedAt)))
  const monday = weekStart(props.today)
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(monday, i)
    return {
      day,
      letter: 'LMMJVSD'[i],
      name: formatDay(day, { weekday: 'long' }),
      done: trained.has(day),
    }
  })
})
const count = computed(() => days.value.filter((d) => d.done).length)
const thisWeek = computed(() => {
  const from = days.value[0]!.day
  const to = days.value[6]!.day
  return props.sessions.filter((s) => {
    const day = localDay(s.startedAt)
    return day >= from && day <= to
  })
})
const total = (key: 'durationSeconds' | 'setCount' | 'volumeKg') =>
  thisWeek.value.reduce((sum, s) => sum + s[key], 0)
const stats = computed(() => [
  { label: 'Tiempo', value: formatDuration(total('durationSeconds')) },
  { label: 'Series', value: String(total('setCount')) },
  { label: 'Volumen', value: formatKg(total('volumeKg')) },
])
const headline = computed(() => {
  if (!props.goal) return `${count.value} ${count.value === 1 ? 'día' : 'días'}`
  return count.value >= props.goal ? '¡Meta cumplida!' : `${count.value} de ${props.goal} días`
})
</script>

<template>
  <section
    aria-labelledby="week-title"
    class="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800"
  >
    <div class="mb-4 flex items-baseline justify-between gap-3">
      <h2 id="week-title" class="font-semibold">Esta semana</h2>
      <p class="font-semibold text-brand-700 dark:text-brand-300">{{ headline }}</p>
    </div>
    <ul class="grid grid-cols-7 gap-1 text-center text-xs">
      <li v-for="d in days" :key="d.day" class="flex flex-col items-center gap-1">
        <span
          class="flex size-8 items-center justify-center rounded-full"
          :class="[
            d.done ? 'bg-brand-600 text-white' : 'bg-stone-100 dark:bg-stone-800',
            d.day === today
              ? 'ring-2 ring-brand-600 ring-offset-2 ring-offset-white dark:ring-brand-400 dark:ring-offset-stone-900'
              : '',
          ]"
        >
          <Check v-if="d.done" class="size-5" aria-hidden="true" />
        </span>
        <span aria-hidden="true" class="mt-1 text-stone-600 dark:text-stone-400">
          {{ d.letter }}
        </span>
        <span class="sr-only">
          {{ d.name }}{{ d.done ? ', entrenaste' : '' }}{{ d.day === today ? ', hoy' : '' }}
        </span>
      </li>
    </ul>
    <dl v-if="thisWeek.length" class="mt-4 grid grid-cols-3 gap-2 text-center">
      <div v-for="s in stats" :key="s.label">
        <dt class="text-sm text-stone-600 dark:text-stone-400">{{ s.label }}</dt>
        <dd class="font-bold">{{ s.value }}</dd>
      </div>
    </dl>
    <RouterLink
      to="/progreso"
      class="mt-2 -mb-3 flex min-h-12 items-center justify-between font-medium text-brand-700 dark:text-brand-300"
    >
      Ver mi progreso <ChevronRight class="size-5" aria-hidden="true" />
    </RouterLink>
  </section>
</template>
