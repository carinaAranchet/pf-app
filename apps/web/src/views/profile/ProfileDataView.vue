<script setup lang="ts">
import {
  ACTIVITY_LEVEL_LABELS,
  ACTIVITY_LEVELS,
  updateProfileSchema,
  type ActivityLevel,
} from '@pf/shared'
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import BaseButton from '@/components/BaseButton.vue'
import ChoiceCard from '@/components/ChoiceCard.vue'
import SubPageHeader from '@/components/SubPageHeader.vue'
import TextField from '@/components/TextField.vue'
import { ApiError } from '@/lib/api'
import { useProfileStore } from '@/stores/profile'

const store = useProfileStore()
const router = useRouter()

const name = ref('')
const birthYear = ref('')
const height = ref('')
const weight = ref('')
const activity = ref<ActivityLevel | null>(null)
const errors = ref<Record<string, string>>({})
const error = ref('')
const saving = ref(false)

onMounted(async () => {
  const me = await store.load()
  const p = me.profile
  name.value = p.displayName ?? ''
  birthYear.value = p.birthYear?.toString() ?? ''
  height.value = p.heightCm?.toString() ?? ''
  weight.value = p.weightKg?.toString() ?? ''
  activity.value = p.activityLevel
})

/** "" → null; "72,5" → 72.5 */
const toNumber = (v: string) => (v.trim() ? Number(v.replace(',', '.')) : null)

async function save() {
  error.value = ''
  errors.value = {}
  const input = {
    displayName: name.value.trim() || null,
    birthYear: toNumber(birthYear.value),
    heightCm: toNumber(height.value),
    weightKg: toNumber(weight.value),
    activityLevel: activity.value,
  }
  const parsed = updateProfileSchema.safeParse(input)
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0])
      errors.value[key] ??= issue.message
    }
    return
  }
  saving.value = true
  try {
    await store.updateProfile(parsed.data)
    router.back()
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'No pudimos guardar. Probá de nuevo.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <SubPageHeader title="Datos personales" subtitle="Todos son opcionales." back="/perfil" />
  <form class="flex flex-col gap-5 px-5 pb-8" novalidate @submit.prevent="save">
    <TextField
      v-model="name"
      label="¿Cómo te llamamos?"
      autocomplete="given-name"
      :error="errors.displayName"
    />
    <TextField
      v-model="birthYear"
      label="Año de nacimiento"
      inputmode="numeric"
      placeholder="Ej.: 1990"
      :error="errors.birthYear"
    />
    <div class="grid grid-cols-2 gap-3">
      <TextField
        v-model="height"
        label="Altura"
        inputmode="decimal"
        suffix="cm"
        :error="errors.heightCm"
      />
      <TextField
        v-model="weight"
        label="Peso"
        inputmode="decimal"
        suffix="kg"
        :error="errors.weightKg"
      />
    </div>

    <fieldset>
      <legend class="mb-2 text-sm font-medium text-stone-700 dark:text-stone-300">
        Nivel de actividad actual
      </legend>
      <div role="radiogroup" class="flex flex-col gap-2">
        <ChoiceCard
          v-for="level in ACTIVITY_LEVELS"
          :key="level"
          :label="ACTIVITY_LEVEL_LABELS[level].label"
          :hint="ACTIVITY_LEVEL_LABELS[level].hint"
          :selected="activity === level"
          @select="activity = activity === level ? null : level"
        />
      </div>
    </fieldset>

    <p
      v-if="error"
      class="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
      role="alert"
    >
      {{ error }}
    </p>
    <BaseButton type="submit" block :loading="saving">Guardar</BaseButton>
  </form>
</template>
