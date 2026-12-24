<script setup lang="ts">
import type { Equipment, TrainingGoal } from '@pf/shared'
import { ChevronLeft } from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import BaseButton from '@/components/BaseButton.vue'
import AvailabilityPicker from '@/components/profile/AvailabilityPicker.vue'
import EquipmentPicker from '@/components/profile/EquipmentPicker.vue'
import GoalPicker from '@/components/profile/GoalPicker.vue'
import RestrictionsEditor from '@/components/profile/RestrictionsEditor.vue'
import { ApiError } from '@/lib/api'
import { useProfileStore } from '@/stores/profile'

const store = useProfileStore()
const router = useRouter()

const steps = [
  {
    title: '¿Qué querés lograr?',
    subtitle: 'Elegí tu objetivo principal. Lo podés cambiar cuando quieras.',
  },
  { title: 'Tu disponibilidad', subtitle: 'Así armamos un plan que entre en tu semana.' },
  { title: '¿Con qué contás?', subtitle: 'Marcá el equipamiento que tenés a mano.' },
  {
    title: 'Lesiones y restricciones',
    subtitle: 'Si tenés alguna, la tenemos en cuenta para cuidarte.',
  },
]
const step = ref(0)
const saving = ref(false)
const error = ref('')

const goal = ref<TrainingGoal | null>(null)
const days = ref<number | null>(null)
const minutes = ref<number | null>(null)
const equipment = ref<Equipment[]>([])

const isLast = computed(() => step.value === steps.length - 1)
const current = computed(() => steps[step.value]!)

onMounted(async () => {
  try {
    await store.load()
    goal.value = store.profile?.trainingGoal ?? null
    days.value = store.profile?.daysPerWeek ?? null
    minutes.value = store.profile?.sessionMinutes ?? null
    equipment.value = [...store.equipment]
  } catch {
    // Si falla, se empieza con todo vacío.
  }
})

async function saveStep() {
  if (step.value === 0 && goal.value) await store.updateProfile({ trainingGoal: goal.value })
  if (step.value === 1 && (days.value || minutes.value)) {
    await store.updateProfile({ daysPerWeek: days.value, sessionMinutes: minutes.value })
  }
  if (step.value === 2) await store.setEquipment(equipment.value)
}

async function next(save: boolean) {
  error.value = ''
  saving.value = true
  try {
    if (save) await saveStep()
    if (isLast.value) {
      await store.completeOnboarding()
      await router.replace('/')
    } else {
      step.value++
      window.scrollTo({ top: 0 })
    }
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'No pudimos guardar. Probá de nuevo.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <main class="flex min-h-dvh flex-col">
    <header
      class="sticky top-0 z-10 bg-stone-50/95 px-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3 backdrop-blur dark:bg-stone-950/95"
    >
      <div class="flex items-center justify-between">
        <button
          v-if="step > 0"
          type="button"
          class="inline-flex min-h-11 items-center gap-1 rounded-xl px-2 font-medium text-brand-700 dark:text-brand-300"
          @click="step--"
        >
          <ChevronLeft class="size-5" aria-hidden="true" /> Atrás
        </button>
        <span v-else />
        <button
          type="button"
          class="min-h-11 rounded-xl px-3 font-medium text-stone-600 dark:text-stone-400"
          :disabled="saving"
          @click="next(false)"
        >
          {{ isLast ? 'Ahora no' : 'Saltar' }}
        </button>
      </div>
      <div
        class="mx-2 mt-2 h-1.5 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800"
        role="progressbar"
        :aria-valuenow="step + 1"
        aria-valuemin="1"
        :aria-valuemax="steps.length"
        :aria-label="`Paso ${step + 1} de ${steps.length}`"
      >
        <div
          class="h-full rounded-full bg-brand-600 transition-all duration-300"
          :style="{ width: `${((step + 1) / steps.length) * 100}%` }"
        />
      </div>
    </header>

    <section class="flex-1 px-5 pt-4 pb-32">
      <p class="mb-1 text-sm font-medium text-brand-700 dark:text-brand-300">
        Paso {{ step + 1 }} de {{ steps.length }}
      </p>
      <h1 class="text-2xl font-bold tracking-tight">{{ current.title }}</h1>
      <p class="mt-1 mb-6 text-stone-600 dark:text-stone-400">{{ current.subtitle }}</p>

      <GoalPicker v-if="step === 0" v-model="goal" />
      <AvailabilityPicker v-else-if="step === 1" v-model:days="days" v-model:minutes="minutes" />
      <EquipmentPicker v-else-if="step === 2" v-model="equipment" />
      <RestrictionsEditor v-else />

      <p
        v-if="error"
        class="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
        role="alert"
      >
        {{ error }}
      </p>
    </section>

    <footer
      class="fixed inset-x-0 bottom-0 border-t border-stone-200 bg-stone-50/95 px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] backdrop-blur dark:border-stone-800 dark:bg-stone-950/95"
    >
      <div class="mx-auto max-w-lg">
        <BaseButton block :loading="saving" @click="next(true)">
          {{ isLast ? 'Terminar' : 'Continuar' }}
        </BaseButton>
      </div>
    </footer>
  </main>
</template>
