<script setup lang="ts">
import { formatPlan, isHighPain, suggestSet, type PerformedSet } from '@pf/shared'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleHelp,
  HeartPulse,
  Pause,
  Play,
  Replace,
  X,
} from 'lucide-vue-next'
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import AlertBox from '@/components/AlertBox.vue'
import BaseButton from '@/components/BaseButton.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import ConflictBadge from '@/components/exercise/ConflictBadge.vue'
import NumberStepper from '@/components/NumberStepper.vue'
import ExercisePicker from '@/components/routine/ExercisePicker.vue'
import HistorySheet from '@/components/training/HistorySheet.vue'
import PainSheet from '@/components/training/PainSheet.vue'
import ScalePicker from '@/components/training/ScalePicker.vue'
import TechniqueSheet from '@/components/training/TechniqueSheet.vue'
import { useNow } from '@/composables/useNow'
import { useWakeLock } from '@/composables/useWakeLock'
import { elapsedMs, formatClock, formatSet, isDone } from '@/lib/workout'
import { useProfileStore } from '@/stores/profile'
import { useTrainingStore } from '@/stores/training'

const router = useRouter()
const training = useTrainingStore()
const profile = useProfileStore()
const now = useNow()
useWakeLock()

const sheet = ref<'pain' | 'history' | 'technique' | 'substitute' | 'finish' | 'exit' | null>(null)
const fatigue = ref<number | null>(null)
const finishing = ref(false)

onMounted(async () => {
  await training.init().catch(() => {})
  if (!training.active) return router.replace('/entrenar')
  if (Object.keys(training.lastPerformance).length === 0) {
    await training.loadLastPerformance().catch(() => {})
  }
})

const session = computed(() => training.active)
const exercise = computed(() => training.current)
const last = computed(() => training.lastPerformance[exercise.value?.exercise.id ?? ''])
const paused = computed(() => session.value?.pausedAt !== null)
const isLast = computed(
  () => !!session.value && session.value.current === session.value.exercises.length - 1,
)
const done = computed(() => !!exercise.value && isDone(exercise.value))
const totalSets = computed(
  () => session.value?.exercises.reduce((n, e) => n + e.sets.length, 0) ?? 0,
)
const missing = computed(() => session.value?.exercises.filter((e) => !isDone(e)).length ?? 0)

// ───── Próxima serie: precargada, se registra con un toque ─────
const next = ref<PerformedSet>({ reps: null, durationSeconds: null, weightKg: null })
let edited = false
watch(
  [() => exercise.value?.id, () => exercise.value?.sets.length, last],
  ([id, count], [oldId, oldCount]) => {
    if (!exercise.value) return
    // Si las últimas cargas llegan tarde, no pisar lo que ya se escribió.
    if (edited && id === oldId && count === oldCount) return
    edited = false
    next.value = suggestSet(exercise.value.plan, exercise.value.sets, last.value)
  },
  { immediate: true },
)
function edit(values: Partial<PerformedSet>) {
  edited = true
  next.value = { ...next.value, ...values }
}
const step = (weight: number | null) => ((weight ?? 0) >= 20 ? 2.5 : 1)

// ───── Descanso ─────
const restMs = computed(() => (session.value?.restEndsAt ?? 0) - now.value)
const resting = computed(() => session.value?.restEndsAt != null && restMs.value > 0)
const restJustEnded = ref(false)
watch(restMs, (ms) => {
  if (session.value?.restEndsAt == null || ms > 0) return
  training.setRest(null)
  // Si volvió a la app mucho después, ya no hace falta avisar.
  if (ms < -5000) return
  restJustEnded.value = true
  navigator.vibrate?.([200, 100, 200])
})
watch(resting, (value) => {
  if (value) restJustEnded.value = false
})
const extendRest = () => training.setRest((session.value?.restEndsAt ?? Date.now()) + 15_000)

function log() {
  if (paused.value) return
  training.logSet({ ...next.value })
}
function removeSet(id: string, label: string) {
  if (window.confirm(`¿Borrar la serie ${label}?`)) training.removeSet(id)
}
function skip() {
  sheet.value = null
  if (isLast.value) sheet.value = 'finish'
  else training.goTo(session.value!.current + 1)
}
async function finish() {
  if (finishing.value) return
  finishing.value = true
  const id = await training.finish(fatigue.value)
  finishing.value = false
  if (id) await router.replace(`/entrenamiento/${id}/resumen`)
}
async function discard() {
  if (totalSets.value && !window.confirm('¿Descartar el entrenamiento y perder las series?')) return
  await training.discard()
  await router.replace('/entrenar')
}

const action =
  'flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-xl bg-white text-xs font-medium shadow-sm transition-colors hover:bg-stone-100 dark:bg-stone-900 dark:hover:bg-stone-800'
const iconButton =
  'flex size-12 shrink-0 items-center justify-center rounded-xl hover:bg-stone-200 disabled:opacity-30 dark:hover:bg-stone-800'
</script>

<template>
  <div v-if="session && exercise" class="flex min-h-dvh flex-col">
    <header class="px-4 pt-[calc(env(safe-area-inset-top)+0.5rem)]">
      <div class="flex items-center gap-1">
        <button type="button" :class="iconButton" aria-label="Salir" @click="sheet = 'exit'">
          <X class="size-6" aria-hidden="true" />
        </button>
        <div class="min-w-0 flex-1 text-center">
          <p class="truncate text-sm font-medium">{{ session.dayName }}</p>
          <p class="text-sm text-stone-600 tabular-nums dark:text-stone-400">
            {{ formatClock(elapsedMs(session, now)) }}{{ paused ? ' · en pausa' : '' }}
          </p>
        </div>
        <button
          type="button"
          :class="iconButton"
          :aria-label="paused ? 'Reanudar' : 'Pausar'"
          @click="paused ? training.resume() : training.pause()"
        >
          <component :is="paused ? Play : Pause" class="size-6" aria-hidden="true" />
        </button>
      </div>
      <div class="mt-1 flex gap-1" aria-hidden="true">
        <span
          v-for="(e, i) in session.exercises"
          :key="e.id"
          class="h-1.5 flex-1 rounded-full"
          :class="
            isDone(e)
              ? 'bg-brand-600'
              : i === session.current
                ? 'bg-brand-300'
                : 'bg-stone-300 dark:bg-stone-700'
          "
        />
      </div>
    </header>

    <section class="flex flex-1 flex-col gap-4 overflow-y-auto px-5 pt-4 pb-4">
      <AlertBox
        v-if="training.saveError"
        tone="danger"
        title="No pudimos guardar en el dispositivo"
      >
        Puede faltar espacio. No cierres la app hasta terminar.
      </AlertBox>

      <div>
        <div class="flex items-center">
          <p class="flex-1 text-sm text-stone-600 dark:text-stone-400">
            Ejercicio {{ session.current + 1 }} de {{ session.exercises.length }}
          </p>
          <button
            type="button"
            :class="iconButton"
            :disabled="session.current === 0"
            aria-label="Ejercicio anterior"
            @click="training.goTo(session.current - 1)"
          >
            <ArrowLeft class="size-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            :class="iconButton"
            :disabled="isLast"
            aria-label="Ejercicio siguiente"
            @click="training.goTo(session.current + 1)"
          >
            <ArrowRight class="size-5" aria-hidden="true" />
          </button>
        </div>
        <h1 class="text-2xl font-bold tracking-tight">{{ exercise.exercise.name }}</h1>
        <p class="mt-1 text-stone-700 dark:text-stone-300">{{ formatPlan(exercise.plan) }}</p>
        <p v-if="exercise.plan.notes" class="text-sm text-stone-600 dark:text-stone-400">
          {{ exercise.plan.notes }}
        </p>
        <ConflictBadge class="mt-2" :conflicts="exercise.exercise.conflicts" />
      </div>

      <button
        type="button"
        class="flex min-h-12 items-center gap-2 rounded-xl bg-stone-200/70 px-4 py-2 text-left text-sm dark:bg-stone-900"
        @click="sheet = 'history'"
      >
        <span class="flex-1">
          <span class="text-stone-600 dark:text-stone-400">Última vez: </span>
          <span class="font-semibold">{{
            last?.sets.length ? last.sets.map(formatSet).join(' · ') : 'sin registros'
          }}</span>
        </span>
        <ArrowRight class="size-4 shrink-0 text-stone-500 dark:text-stone-400" aria-hidden="true" />
      </button>
      <AlertBox v-if="isHighPain(last?.pain)" tone="warning" title="Ojo con este ejercicio">
        La última vez anotaste dolor {{ last?.pain }}/10. No subas la carga y pará si vuelve.
      </AlertBox>

      <ul v-if="exercise.sets.length" class="flex flex-wrap gap-2" aria-label="Series registradas">
        <li v-for="(s, i) in exercise.sets" :key="s.id">
          <button
            type="button"
            class="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-brand-100 px-4 text-sm font-semibold text-brand-900 dark:bg-brand-900 dark:text-brand-50"
            :aria-label="`Serie ${i + 1}: ${formatSet(s)}. Borrar`"
            @click="removeSet(s.id, formatSet(s))"
          >
            <Check class="size-4" aria-hidden="true" /> {{ formatSet(s) }}
          </button>
        </li>
      </ul>

      <div v-if="done">
        <p class="mb-2 font-semibold">¿Qué tan difícil fue?</p>
        <ScalePicker
          label="Esfuerzo percibido"
          :min="1"
          low="muy fácil"
          high="al límite"
          :model-value="exercise.rpe"
          @update:model-value="training.patchExercise({ rpe: $event })"
        />
      </div>
    </section>

    <!-- Controles: en la mitad inferior, al alcance del pulgar -->
    <footer
      class="sticky bottom-0 flex flex-col gap-3 border-t border-stone-200 bg-stone-50 px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] dark:border-stone-800 dark:bg-stone-950"
    >
      <div v-if="paused" class="flex flex-col gap-3">
        <p class="text-center text-stone-600 dark:text-stone-400">
          El entrenamiento está en pausa.
        </p>
        <BaseButton block class="min-h-16 text-lg" @click="training.resume()">Reanudar</BaseButton>
      </div>
      <template v-else>
        <div class="flex gap-2">
          <button type="button" :class="action" @click="sheet = 'technique'">
            <CircleHelp class="size-5" aria-hidden="true" /> Cómo se hace
          </button>
          <button type="button" :class="action" @click="sheet = 'substitute'">
            <Replace class="size-5" aria-hidden="true" /> Sustituir
          </button>
          <button
            type="button"
            :class="[action, exercise.pain ? 'text-red-700 dark:text-red-300' : '']"
            @click="sheet = 'pain'"
          >
            <HeartPulse class="size-5" aria-hidden="true" />
            {{ exercise.pain ? `Dolor ${exercise.pain}/10` : 'Me duele' }}
          </button>
        </div>

        <div
          v-if="resting"
          class="flex items-center gap-2 rounded-2xl bg-brand-900 p-2 pl-4 text-white"
        >
          <p class="flex-1">
            <span class="block text-xs text-white">Descanso</span>
            <span class="text-3xl font-bold tabular-nums" role="timer">
              {{ formatClock(restMs) }}
            </span>
          </p>
          <button
            type="button"
            class="min-h-12 rounded-xl bg-white/15 px-4 font-semibold"
            aria-label="Sumar 15 segundos de descanso"
            @click="extendRest"
          >
            +15 s
          </button>
          <button
            type="button"
            class="min-h-12 rounded-xl bg-white/15 px-4 font-semibold"
            @click="training.setRest(null)"
          >
            Saltar
          </button>
        </div>
        <p class="sr-only" aria-live="assertive">
          {{ restJustEnded ? 'Terminó el descanso' : '' }}
        </p>

        <template v-if="!done">
          <div class="grid grid-cols-2 gap-3">
            <NumberStepper
              v-if="next.durationSeconds !== null"
              label="Segundos"
              :min="1"
              :max="7200"
              :step="next.durationSeconds >= 300 ? 60 : 5"
              :model-value="next.durationSeconds"
              @update:model-value="edit({ durationSeconds: $event })"
            />
            <NumberStepper
              v-else
              label="Repeticiones"
              :min="0"
              :max="200"
              :model-value="next.reps"
              @update:model-value="edit({ reps: $event })"
            />
            <NumberStepper
              label="Peso (kg)"
              :min="0"
              :max="500"
              :step="step(next.weightKg)"
              optional
              decimals
              :model-value="next.weightKg"
              @update:model-value="edit({ weightKg: $event })"
            />
          </div>
          <BaseButton block class="min-h-16 text-lg" @click="log">
            Registrar serie {{ exercise.sets.length + 1 }} de {{ exercise.plan.sets }}
          </BaseButton>
          <BaseButton variant="ghost" block @click="skip">
            {{ exercise.sets.length ? 'Dejar este ejercicio acá' : 'Omitir ejercicio' }}
          </BaseButton>
        </template>
        <template v-else>
          <BaseButton block class="min-h-16 text-lg" @click="skip">
            {{ isLast ? 'Terminar entrenamiento' : 'Siguiente ejercicio' }}
          </BaseButton>
          <BaseButton variant="ghost" block @click="log">
            Registrar otra serie ({{ formatSet(next) }})
          </BaseButton>
        </template>
      </template>
    </footer>

    <PainSheet
      v-if="sheet === 'pain'"
      :pain="exercise.pain"
      :zone="exercise.painZone"
      :stored="profile.hasHealthConsent"
      @update:pain="training.patchExercise({ pain: $event })"
      @update:zone="training.patchExercise({ painZone: $event })"
      @substitute="sheet = 'substitute'"
      @skip="skip"
      @close="sheet = null"
    />
    <HistorySheet v-if="sheet === 'history'" :exercise="exercise.exercise" @close="sheet = null" />
    <TechniqueSheet
      v-if="sheet === 'technique'"
      :exercise="exercise.exercise"
      @close="sheet = null"
    />
    <ExercisePicker
      v-if="sheet === 'substitute'"
      :used-ids="session.exercises.map((e) => e.exercise.id)"
      :replacing="exercise.exercise"
      @pick="(training.substitute($event), (sheet = null))"
      @close="sheet = null"
    />

    <BottomSheet v-if="sheet === 'finish'" title="Terminar entrenamiento" @close="sheet = null">
      <div class="flex flex-col gap-4">
        <p v-if="!totalSets" class="text-stone-700 dark:text-stone-300">
          Todavía no registraste ninguna serie.
        </p>
        <template v-else>
          <p v-if="missing" class="text-stone-700 dark:text-stone-300">
            {{
              missing === 1
                ? 'Te queda 1 ejercicio sin completar.'
                : `Te quedan ${missing} ejercicios sin completar.`
            }}
            Podés terminar igual.
          </p>
          <div>
            <p class="mb-2 font-semibold">¿Qué tan cansado quedó tu cuerpo?</p>
            <ScalePicker
              v-model="fatigue"
              label="Fatiga"
              :min="1"
              low="como si nada"
              high="sin energía"
            />
          </div>
        </template>
      </div>
      <template #footer>
        <BaseButton v-if="totalSets" block :loading="finishing" @click="finish">
          Terminar y ver resumen
        </BaseButton>
        <BaseButton v-else block variant="secondary" @click="sheet = null">
          Seguir entrenando
        </BaseButton>
      </template>
    </BottomSheet>

    <BottomSheet v-if="sheet === 'exit'" title="¿Qué querés hacer?" @close="sheet = null">
      <div class="flex flex-col gap-2 pb-4">
        <BaseButton block variant="secondary" @click="router.push('/entrenar')">
          Salir y seguir después
        </BaseButton>
        <BaseButton v-if="totalSets" block variant="secondary" @click="sheet = 'finish'">
          Terminar ahora
        </BaseButton>
        <BaseButton block variant="danger" @click="discard">Descartar entrenamiento</BaseButton>
      </div>
    </BottomSheet>
  </div>
</template>
