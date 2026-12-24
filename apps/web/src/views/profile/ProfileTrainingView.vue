<script setup lang="ts">
import type { TrainingGoal } from '@pf/shared'
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import BaseButton from '@/components/BaseButton.vue'
import AvailabilityPicker from '@/components/profile/AvailabilityPicker.vue'
import GoalPicker from '@/components/profile/GoalPicker.vue'
import SubPageHeader from '@/components/SubPageHeader.vue'
import { ApiError } from '@/lib/api'
import { useProfileStore } from '@/stores/profile'

const store = useProfileStore()
const router = useRouter()
const goal = ref<TrainingGoal | null>(null)
const days = ref<number | null>(null)
const minutes = ref<number | null>(null)
const saving = ref(false)
const error = ref('')

onMounted(async () => {
  const { profile } = await store.load()
  goal.value = profile.trainingGoal
  days.value = profile.daysPerWeek
  minutes.value = profile.sessionMinutes
})

async function save() {
  error.value = ''
  saving.value = true
  try {
    await store.updateProfile({
      trainingGoal: goal.value,
      daysPerWeek: days.value,
      sessionMinutes: minutes.value,
    })
    router.back()
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'No pudimos guardar. Probá de nuevo.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <SubPageHeader title="Objetivo y disponibilidad" back="/perfil" />
  <div class="flex flex-col gap-8 px-5 pb-8">
    <section>
      <h2 class="mb-3 font-semibold">Objetivo principal</h2>
      <GoalPicker v-model="goal" />
    </section>
    <AvailabilityPicker v-model:days="days" v-model:minutes="minutes" />
    <p
      v-if="error"
      class="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
      role="alert"
    >
      {{ error }}
    </p>
    <BaseButton block :loading="saving" @click="save">Guardar</BaseButton>
  </div>
</template>
