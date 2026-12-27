<script setup lang="ts">
import {
  EQUIPMENT_LABELS,
  MUSCLE_GROUP_LABELS,
  MUSCLE_GROUPS,
  type ExerciseSummary,
} from '@pf/shared'
import { Check, Plus, Search } from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import ChipButton from '@/components/ChipButton.vue'
import ErrorRetry from '@/components/ErrorRetry.vue'
import ConflictBadge from '@/components/exercise/ConflictBadge.vue'
import { ApiError } from '@/lib/api'
import { activeFilterCount, emptyFilters, filterExercises } from '@/lib/exercise-filters'
import { useCatalogStore } from '@/stores/catalog'
import { useProfileStore } from '@/stores/profile'

/** Selector de ejercicios. Con `replacing`, muestra primero las alternativas de ese ejercicio. */
const props = defineProps<{
  usedIds: string[]
  replacing?: ExerciseSummary
  /** Se elige uno solo: quien lo usa cierra el selector. */
  single?: boolean
}>()
defineEmits<{ pick: [exercise: ExerciseSummary]; close: [] }>()

const catalog = useCatalogStore()
const profile = useProfileStore()
const filters = ref(emptyFilters())
const alternatives = ref<ExerciseSummary[]>([])
const loading = ref(true)
const error = ref('')

const results = computed(() =>
  filterExercises(catalog.exercises, filters.value, profile.equipment).filter(
    (e) => e.id !== props.replacing?.id,
  ),
)
const sections = computed(() => {
  const browsing = !filters.value.query && activeFilterCount(filters.value) === 0
  if (!browsing || alternatives.value.length === 0) return [{ title: '', items: results.value }]
  const ids = new Set(alternatives.value.map((a) => a.id))
  return [
    { title: 'Alternativas sugeridas', items: alternatives.value },
    { title: 'Todos los ejercicios', items: results.value.filter((e) => !ids.has(e.id)) },
  ]
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [detail] = await Promise.all([
      // Sin las alternativas igual se puede elegir del catálogo completo.
      props.replacing ? catalog.loadDetail(props.replacing.slug).catch(() => null) : null,
      catalog.load(),
      profile.load(),
    ])
    // Los avisos salen del catálogo: el detalle guardado puede ser anterior a una restricción nueva.
    const byId = new Map(catalog.exercises.map((e) => [e.id, e]))
    alternatives.value = (detail?.alternatives ?? [])
      .map((a) => byId.get(a.id) ?? a)
      .sort((a, b) => a.conflicts.length - b.conflicts.length)
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'No pudimos cargar los ejercicios.'
  } finally {
    loading.value = false
  }
}
onMounted(load)

const subtitle = (e: ExerciseSummary) =>
  [
    MUSCLE_GROUP_LABELS[e.primaryMuscle],
    e.equipment.map((q) => EQUIPMENT_LABELS[q]).join(', ') || 'Sin equipamiento',
  ].join(' · ')
</script>

<template>
  <BottomSheet
    :title="
      replacing ? `Sustituir ${replacing.name}` : single ? 'Elegir ejercicio' : 'Agregar ejercicios'
    "
    @close="$emit('close')"
  >
    <div class="sticky top-0 z-10 -mx-5 bg-stone-50 px-5 pt-1 pb-3 dark:bg-stone-950">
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
          class="min-h-12 w-full rounded-xl border border-stone-300 bg-white pr-4 pl-12 text-base focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-stone-700 dark:bg-stone-900"
        />
      </label>
      <div
        class="-mx-5 mt-3 no-scrollbar flex gap-2 overflow-x-auto px-5 pb-1"
        role="group"
        aria-label="Filtros"
      >
        <ChipButton
          v-if="profile.restrictions.length"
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
          v-for="m in MUSCLE_GROUPS"
          :key="m"
          multiple
          :selected="filters.muscle === m"
          @click="filters.muscle = filters.muscle === m ? null : m"
        >
          {{ MUSCLE_GROUP_LABELS[m] }}
        </ChipButton>
      </div>
    </div>

    <!-- Alto mínimo: la hoja no salta al filtrar. -->
    <div class="min-h-[55dvh]">
      <div v-if="loading" class="flex flex-col gap-2">
        <div
          v-for="i in 5"
          :key="i"
          class="h-16 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800"
        />
      </div>
      <ErrorRetry v-else-if="error" :message="error" @retry="load" />
      <template v-for="section in sections" v-else :key="section.title">
        <h3
          v-if="section.title"
          class="mt-2 mb-2 text-sm font-medium text-stone-600 dark:text-stone-400"
        >
          {{ section.title }}
        </h3>
        <p v-if="!section.items.length" class="py-8 text-center text-stone-600 dark:text-stone-400">
          No hay ejercicios con esos filtros.
        </p>
        <ul class="mb-3 flex flex-col gap-2">
          <li v-for="e in section.items" :key="e.id">
            <button
              type="button"
              class="flex min-h-16 w-full items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-sm transition-colors hover:bg-stone-100 dark:bg-stone-900 dark:hover:bg-stone-800"
              @click="$emit('pick', e)"
            >
              <span class="min-w-0 flex-1">
                <span class="block font-semibold">{{ e.name }}</span>
                <span class="block text-sm text-stone-600 dark:text-stone-400">
                  {{ subtitle(e) }}
                </span>
                <ConflictBadge class="mt-1" :conflicts="e.conflicts" />
              </span>
              <span
                v-if="usedIds.includes(e.id)"
                class="flex shrink-0 items-center gap-1 text-sm font-medium text-brand-700 dark:text-brand-300"
              >
                <Check class="size-5" aria-hidden="true" /> {{ single ? 'Elegido' : 'En el día' }}
              </span>
              <Plus
                v-else
                class="size-6 shrink-0 text-brand-600 dark:text-brand-400"
                aria-hidden="true"
              />
            </button>
          </li>
        </ul>
      </template>
    </div>
    <template v-if="!replacing && !single" #footer>
      <BaseButton block @click="$emit('close')">Listo</BaseButton>
    </template>
  </BottomSheet>
</template>
