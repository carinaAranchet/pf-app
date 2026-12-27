<script lang="ts">
import { ref as moduleRef } from 'vue'
import { emptyFilters as moduleEmpty, type ExerciseFilters } from '@/lib/exercise-filters'

// Los filtros sobreviven al ir al detalle de un ejercicio y volver.
const filters = moduleRef<ExerciseFilters>(moduleEmpty())
</script>

<script setup lang="ts">
import { DIFFICULTIES, DIFFICULTY_LABELS, MUSCLE_GROUP_LABELS, MUSCLE_GROUPS } from '@pf/shared'
import { Search, SearchX, X } from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import ChipButton from '@/components/ChipButton.vue'
import ExerciseCard from '@/components/exercise/ExerciseCard.vue'
import SubPageHeader from '@/components/SubPageHeader.vue'
import { ApiError } from '@/lib/api'
import { activeFilterCount, emptyFilters, filterExercises } from '@/lib/exercise-filters'
import { useCatalogStore } from '@/stores/catalog'
import { useProfileStore } from '@/stores/profile'

const catalog = useCatalogStore()
const profile = useProfileStore()
const loading = ref(!catalog.loaded)
const error = ref('')

const hasRestrictions = computed(() => profile.restrictions.length > 0)
const results = computed(() => filterExercises(catalog.exercises, filters.value, profile.equipment))
const count = computed(() => activeFilterCount(filters.value))

async function load() {
  error.value = ''
  loading.value = !catalog.loaded
  try {
    await Promise.all([catalog.load(), profile.load()])
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'No pudimos cargar los ejercicios.'
  } finally {
    loading.value = false
  }
}

onMounted(load)

function reset() {
  filters.value = emptyFilters()
}
</script>

<template>
  <SubPageHeader
    title="Ejercicios"
    subtitle="Biblioteca con técnica, errores frecuentes y alternativas."
    back="/entrenar"
  />

  <div class="sticky top-0 z-10 bg-stone-50/95 px-5 pt-1 pb-3 backdrop-blur dark:bg-stone-950/95">
    <label class="relative block">
      <span class="sr-only">Buscar ejercicios</span>
      <Search
        class="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-stone-400"
        aria-hidden="true"
      />
      <input
        v-model="filters.query"
        type="search"
        enterkeyhint="search"
        placeholder="Buscar por nombre o músculo"
        class="min-h-12 w-full rounded-xl border border-stone-300 bg-white pr-11 pl-12 text-base focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-stone-700 dark:bg-stone-900"
      />
      <button
        v-if="filters.query"
        type="button"
        class="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-stone-500 dark:text-stone-400"
        aria-label="Borrar búsqueda"
        @click="filters.query = ''"
      >
        <X class="size-5" aria-hidden="true" />
      </button>
    </label>

    <div
      class="-mx-5 mt-3 no-scrollbar flex gap-2 overflow-x-auto px-5 pb-1"
      role="group"
      aria-label="Filtros rápidos"
    >
      <ChipButton
        v-if="hasRestrictions"
        multiple
        :selected="filters.onlyCompatible"
        @click="filters.onlyCompatible = !filters.onlyCompatible"
      >
        Compatibles conmigo
      </ChipButton>
      <ChipButton
        multiple
        :selected="filters.onlyMyEquipment"
        @click="filters.onlyMyEquipment = !filters.onlyMyEquipment"
      >
        Con mi equipamiento
      </ChipButton>
      <ChipButton
        multiple
        :selected="filters.onlyFavorites"
        @click="filters.onlyFavorites = !filters.onlyFavorites"
      >
        Favoritos
      </ChipButton>
      <ChipButton
        v-for="d in DIFFICULTIES"
        :key="d"
        :selected="filters.difficulty === d"
        @click="filters.difficulty = filters.difficulty === d ? null : d"
      >
        {{ DIFFICULTY_LABELS[d] }}
      </ChipButton>
    </div>

    <div
      class="-mx-5 mt-2 no-scrollbar flex gap-2 overflow-x-auto px-5 pb-1"
      role="radiogroup"
      aria-label="Grupo muscular"
    >
      <ChipButton :selected="filters.muscle === null" @click="filters.muscle = null"
        >Todos</ChipButton
      >
      <ChipButton
        v-for="m in MUSCLE_GROUPS"
        :key="m"
        :selected="filters.muscle === m"
        @click="filters.muscle = filters.muscle === m ? null : m"
      >
        {{ MUSCLE_GROUP_LABELS[m] }}
      </ChipButton>
    </div>
  </div>

  <section class="px-5 pb-8" aria-live="polite">
    <div v-if="loading" class="flex flex-col gap-2">
      <div
        v-for="i in 6"
        :key="i"
        class="h-24 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800"
      />
    </div>

    <div v-else-if="error" class="flex flex-col items-center gap-3 py-10 text-center">
      <p class="text-stone-600 dark:text-stone-400">{{ error }}</p>
      <BaseButton variant="secondary" @click="load">Reintentar</BaseButton>
    </div>

    <template v-else>
      <p class="mb-2 text-sm text-stone-600 dark:text-stone-400">
        {{ results.length }} {{ results.length === 1 ? 'ejercicio' : 'ejercicios' }}
        <button
          v-if="count || filters.query"
          type="button"
          class="ml-2 font-medium text-brand-700 underline dark:text-brand-300"
          @click="reset"
        >
          Limpiar filtros
        </button>
      </p>
      <ul v-if="results.length" class="flex flex-col gap-2">
        <li v-for="e in results" :key="e.id">
          <ExerciseCard :exercise="e" />
        </li>
      </ul>
      <div v-else class="flex flex-col items-center gap-3 py-10 text-center">
        <SearchX class="size-10 text-stone-400" aria-hidden="true" />
        <p class="text-stone-600 dark:text-stone-400">No hay ejercicios con esos filtros.</p>
        <BaseButton variant="secondary" @click="reset">Limpiar filtros</BaseButton>
      </div>
    </template>
  </section>
</template>
