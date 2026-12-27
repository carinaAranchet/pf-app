<script setup lang="ts">
import {
  BODY_ZONE_LABELS,
  DIFFICULTY_LABELS,
  EQUIPMENT_LABELS,
  MODALITY_LABELS,
  MUSCLE_GROUP_LABELS,
  RESTRICTION_TYPE_LABELS,
  type ExerciseDetail,
} from '@pf/shared'
import { CircleCheck, CircleX, ShieldAlert } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AlertBox from '@/components/AlertBox.vue'
import BaseButton from '@/components/BaseButton.vue'
import ExerciseCard from '@/components/exercise/ExerciseCard.vue'
import ExerciseMedia from '@/components/exercise/ExerciseMedia.vue'
import FavoriteButton from '@/components/exercise/FavoriteButton.vue'
import SubPageHeader from '@/components/SubPageHeader.vue'
import { ApiError } from '@/lib/api'
import { useCatalogStore } from '@/stores/catalog'

const route = useRoute()
const catalog = useCatalogStore()
const error = ref('')
const loading = ref(true)
const slug = computed(() => String(route.params.slug))
// Se lee del store para reflejar al instante los cambios de favorito.
const exercise = computed<ExerciseDetail | undefined>(() => catalog.details[slug.value])

const strict = computed(() => exercise.value?.conflicts.some((c) => c.severity === 'estricta'))
const compatibleAlternatives = computed(
  () => exercise.value?.alternatives.filter((a) => a.conflicts.length === 0) ?? [],
)
const muscles = computed(() => {
  const e = exercise.value
  if (!e) return ''
  return [e.primaryMuscle, ...e.secondaryMuscles].map((m) => MUSCLE_GROUP_LABELS[m]).join(', ')
})

async function load() {
  error.value = ''
  loading.value = !catalog.details[slug.value]
  try {
    await catalog.loadDetail(slug.value)
  } catch (e) {
    error.value =
      e instanceof ApiError && e.status === 404
        ? 'No encontramos este ejercicio.'
        : 'No pudimos cargar el ejercicio.'
  } finally {
    loading.value = false
  }
}

watch(slug, load, { immediate: true })
</script>

<template>
  <SubPageHeader :title="exercise?.name ?? 'Ejercicio'" back="/ejercicios" />

  <div v-if="loading" class="flex flex-col gap-4 px-5">
    <div class="aspect-video animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800" />
    <div class="h-24 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800" />
  </div>

  <div
    v-else-if="error || !exercise"
    class="flex flex-col items-center gap-3 px-5 py-10 text-center"
  >
    <p class="text-stone-600 dark:text-stone-400">{{ error }}</p>
    <BaseButton variant="secondary" @click="load">Reintentar</BaseButton>
  </div>

  <article v-else class="flex flex-col gap-6 px-5 pb-10">
    <ExerciseMedia :media-key="exercise.mediaKey" :name="exercise.name" />
    <p v-if="exercise.mediaCredit" class="-mt-4 text-xs text-stone-500 dark:text-stone-400">
      {{ exercise.mediaCredit }}
    </p>

    <div class="flex items-start gap-3">
      <p class="flex-1 text-stone-700 dark:text-stone-300">{{ exercise.description }}</p>
      <FavoriteButton
        :exercise-id="exercise.id"
        :name="exercise.name"
        :favorite="exercise.isFavorite"
      />
    </div>

    <dl class="grid grid-cols-2 gap-3 text-sm">
      <div class="rounded-xl bg-white p-3 shadow-sm dark:bg-stone-900">
        <dt class="text-stone-500 dark:text-stone-400">Músculos</dt>
        <dd class="font-medium">{{ muscles }}</dd>
      </div>
      <div class="rounded-xl bg-white p-3 shadow-sm dark:bg-stone-900">
        <dt class="text-stone-500 dark:text-stone-400">Dificultad</dt>
        <dd class="font-medium">{{ DIFFICULTY_LABELS[exercise.difficulty] }}</dd>
      </div>
      <div class="rounded-xl bg-white p-3 shadow-sm dark:bg-stone-900">
        <dt class="text-stone-500 dark:text-stone-400">Equipamiento</dt>
        <dd class="font-medium">
          {{
            exercise.equipment.length
              ? exercise.equipment.map((e) => EQUIPMENT_LABELS[e]).join(', ')
              : 'Ninguno'
          }}
        </dd>
      </div>
      <div class="rounded-xl bg-white p-3 shadow-sm dark:bg-stone-900">
        <dt class="text-stone-500 dark:text-stone-400">Tipo</dt>
        <dd class="font-medium">{{ MODALITY_LABELS[exercise.modality] }}</dd>
      </div>
    </dl>

    <!-- RF-017: advertencia por restricciones registradas -->
    <AlertBox
      v-if="exercise.conflicts.length"
      :tone="strict ? 'danger' : 'warning'"
      :title="strict ? 'No recomendado para vos' : 'Hacelo con precaución'"
    >
      <p class="mb-2">Según tus restricciones, este ejercicio puede no ser compatible:</p>
      <ul class="mb-2 list-disc pl-5">
        <li v-for="c in exercise.conflicts" :key="`${c.bodyZone}-${c.type}`">
          {{ BODY_ZONE_LABELS[c.bodyZone] }}: {{ RESTRICTION_TYPE_LABELS[c.type].toLowerCase() }}
        </li>
      </ul>
      <p v-if="compatibleAlternatives.length">Más abajo tenés alternativas compatibles.</p>
      <p v-else>Consultá con un profesional antes de hacerlo.</p>
    </AlertBox>

    <section>
      <h2 class="mb-3 text-lg font-semibold">Cómo hacerlo</h2>
      <ol class="flex flex-col gap-3">
        <li v-for="(step, i) in exercise.instructions" :key="i" class="flex gap-3">
          <span
            class="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white"
            aria-hidden="true"
          >
            {{ i + 1 }}
          </span>
          <span class="pt-0.5">{{ step }}</span>
        </li>
      </ol>
    </section>

    <section>
      <h2 class="mb-3 text-lg font-semibold">Errores frecuentes</h2>
      <ul class="flex flex-col gap-2">
        <li v-for="(m, i) in exercise.commonMistakes" :key="i" class="flex gap-3">
          <CircleX class="mt-0.5 size-5 shrink-0 text-red-500" aria-hidden="true" />
          <span>{{ m }}</span>
        </li>
      </ul>
    </section>

    <section v-if="exercise.precautions.length">
      <h2 class="mb-3 text-lg font-semibold">Precauciones</h2>
      <ul class="flex flex-col gap-2">
        <li v-for="(p, i) in exercise.precautions" :key="i" class="flex gap-3">
          <ShieldAlert class="mt-0.5 size-5 shrink-0 text-amber-500" aria-hidden="true" />
          <span>{{ p }}</span>
        </li>
      </ul>
    </section>

    <section v-if="exercise.contraindications.length && !exercise.conflicts.length">
      <h2 class="mb-3 text-lg font-semibold">Tené en cuenta</h2>
      <p class="mb-2 text-sm text-stone-600 dark:text-stone-400">
        Puede no ser adecuado si tenés alguna de estas restricciones:
      </p>
      <ul class="flex flex-col gap-1 text-sm">
        <li
          v-for="c in exercise.contraindications"
          :key="`${c.bodyZone}-${c.type}`"
          class="flex gap-2"
        >
          <CircleCheck class="size-4 shrink-0 text-stone-400" aria-hidden="true" />
          {{ BODY_ZONE_LABELS[c.bodyZone] }}: {{ RESTRICTION_TYPE_LABELS[c.type].toLowerCase() }}
        </li>
      </ul>
    </section>

    <section v-if="exercise.alternatives.length">
      <h2 class="mb-3 text-lg font-semibold">Alternativas</h2>
      <ul class="flex flex-col gap-2">
        <li v-for="a in exercise.alternatives" :key="a.id">
          <ExerciseCard :exercise="a" />
        </li>
      </ul>
    </section>
  </article>
</template>
