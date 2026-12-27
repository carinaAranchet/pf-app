<script setup lang="ts">
import {
  estimateDayMinutes,
  ROUTINE_BLOCK_LABELS,
  ROUTINE_LIMITS,
  sortByBlock,
  type ExerciseSummary,
  type RoutineBlock,
} from '@pf/shared'
import { ArrowLeft, ArrowRight, Plus, Trash2 } from 'lucide-vue-next'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import AlertBox from '@/components/AlertBox.vue'
import BaseButton from '@/components/BaseButton.vue'
import ChipButton from '@/components/ChipButton.vue'
import ErrorRetry from '@/components/ErrorRetry.vue'
import DraftBlockList from '@/components/routine/DraftBlockList.vue'
import ExercisePicker from '@/components/routine/ExercisePicker.vue'
import ItemSheet from '@/components/routine/ItemSheet.vue'
import SubPageHeader from '@/components/SubPageHeader.vue'
import TextField from '@/components/TextField.vue'
import { ApiError } from '@/lib/api'
import {
  draftFromDetail,
  draftProblem,
  draftToInput,
  emptyDraft,
  groupByBlock,
  moveInBlock,
  newDay,
  newItem,
  replaceExercise,
  type DraftItem,
  type RoutineDraft,
} from '@/lib/routine-draft'
import { useRoutinesStore } from '@/stores/routines'

const route = useRoute()
const router = useRouter()
const store = useRoutinesStore()
/** Sin id se está creando una rutina nueva. */
const id = route.params.id ? String(route.params.id) : null
const parent = id ? `/rutinas/${id}` : '/entrenar'

const draft = ref<RoutineDraft | null>(null)
const baseVersion = ref(1)
const original = ref('')
const dayIndex = ref(0)
const loadError = ref('')
const saveError = ref('')
const conflict = ref(false)
const saving = ref(false)

const serialize = (d: RoutineDraft) => JSON.stringify(draftToInput(d))
const dirty = computed(() => !!draft.value && serialize(draft.value) !== original.value)
const day = computed(() => draft.value?.days[dayIndex.value])
const groups = computed(() => groupByBlock(day.value?.items ?? []))
const dayIsFull = computed(() => (day.value?.items.length ?? 0) >= ROUTINE_LIMITS.itemsPerDay)

function start(d: RoutineDraft) {
  draft.value = d
  original.value = serialize(d)
  dayIndex.value = 0
}

async function load() {
  loadError.value = ''
  saveError.value = ''
  conflict.value = false
  if (!id) return start(emptyDraft())
  draft.value = null
  try {
    const routine = await store.loadDetail(id)
    baseVersion.value = routine.version
    start(draftFromDetail(routine))
  } catch (e) {
    loadError.value = e instanceof ApiError ? e.message : 'No pudimos cargar la rutina.'
  }
}
onMounted(load)

// ───── Días ─────
function addDay() {
  const days = draft.value!.days
  days.push(newDay(days.length + 1))
  dayIndex.value = days.length - 1
}
function moveDay(delta: number) {
  const days = draft.value!.days
  const [moved] = days.splice(dayIndex.value, 1)
  dayIndex.value += delta
  days.splice(dayIndex.value, 0, moved!)
}
function removeDay() {
  const d = day.value!
  if (d.items.length && !window.confirm(`¿Quitar “${d.name}” con sus ejercicios?`)) return
  draft.value!.days.splice(dayIndex.value, 1)
  dayIndex.value = Math.max(0, dayIndex.value - 1)
}

// ───── Ejercicios ─────
const picking = ref<'add' | 'replace' | null>(null)
const openKey = ref<string | null>(null)
const openItem = computed(() => day.value?.items.find((i) => i.key === openKey.value))
const openPosition = computed(() => {
  const siblings = day.value?.items.filter((i) => i.block === openItem.value?.block) ?? []
  return { index: siblings.findIndex((i) => i.key === openKey.value), count: siblings.length }
})

function setItem(item: DraftItem) {
  day.value!.items = sortByBlock(day.value!.items.map((i) => (i.key === item.key ? item : i)))
}
function move(block: RoutineBlock, from: number, to: number) {
  day.value!.items = moveInBlock(day.value!.items, block, from, to)
}
function pick(exercise: ExerciseSummary) {
  if (picking.value === 'replace') {
    if (openItem.value) setItem(replaceExercise(openItem.value, exercise))
    picking.value = null
    return
  }
  if (dayIsFull.value) return
  day.value!.items = sortByBlock([...day.value!.items, newItem(exercise)])
  if (dayIsFull.value) picking.value = null
}
function removeItem() {
  day.value!.items = day.value!.items.filter((i) => i.key !== openKey.value)
  openKey.value = null
}

// ───── Guardar y salir ─────
async function save() {
  if (!draft.value || saving.value) return
  conflict.value = false
  saveError.value = draftProblem(draft.value) ?? ''
  if (saveError.value) return
  saving.value = true
  try {
    const input = draftToInput(draft.value)
    const saved = id
      ? await store.save(id, { ...input, baseVersion: baseVersion.value })
      : await store.create(input)
    original.value = serialize(draft.value)
    // Al editar, volver al detalle sin dejar el editor en el historial del navegador.
    if (id && window.history.state?.back === parent) router.back()
    else await router.replace(`/rutinas/${saved.id}`)
  } catch (e) {
    conflict.value = !!id && e instanceof ApiError && e.status === 409
    saveError.value = e instanceof ApiError ? e.message : 'No pudimos guardar la rutina.'
  } finally {
    saving.value = false
  }
}

onBeforeRouteLeave(
  () => !dirty.value || window.confirm('Tenés cambios sin guardar. ¿Salir igual y perderlos?'),
)
function warnUnload(e: BeforeUnloadEvent) {
  if (dirty.value) e.preventDefault()
}
onMounted(() => window.addEventListener('beforeunload', warnUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', warnUnload))

const iconButton =
  'flex size-11 items-center justify-center rounded-xl text-stone-600 hover:bg-stone-200 disabled:opacity-30 dark:text-stone-300 dark:hover:bg-stone-800'
</script>

<template>
  <SubPageHeader :title="id ? 'Editar rutina' : 'Nueva rutina'" :back="parent" />

  <ErrorRetry v-if="loadError" :message="loadError" @retry="load" />
  <div v-else-if="!draft || !day" class="flex flex-col gap-3 px-5">
    <div
      v-for="i in 4"
      :key="i"
      class="h-20 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800"
    />
  </div>

  <form v-else class="flex flex-col gap-5 px-5 pb-48" novalidate @submit.prevent="save">
    <TextField
      v-model="draft.name"
      label="Nombre de la rutina"
      placeholder="Ej.: Fuerza 3 días"
      :maxlength="ROUTINE_LIMITS.nameLength"
    />

    <div
      class="-mx-5 no-scrollbar flex gap-2 overflow-x-auto px-5 pb-1"
      role="radiogroup"
      aria-label="Día de entrenamiento"
    >
      <ChipButton
        v-for="(d, i) in draft.days"
        :key="d.key"
        :selected="i === dayIndex"
        @click="dayIndex = i"
      >
        {{ d.name || `Día ${i + 1}` }}
      </ChipButton>
      <button
        v-if="draft.days.length < ROUTINE_LIMITS.days"
        type="button"
        class="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full border border-dashed border-stone-400 px-4 text-sm font-medium dark:border-stone-600"
        @click="addDay"
      >
        <Plus class="size-4" aria-hidden="true" /> Agregar día
      </button>
    </div>

    <section :key="day.key" class="flex flex-col gap-4">
      <TextField v-model="day.name" label="Nombre del día" :maxlength="ROUTINE_LIMITS.nameLength" />
      <div class="flex items-center gap-1">
        <p class="flex-1 text-sm text-stone-600 dark:text-stone-400">
          <template v-if="day.items.length">
            {{ day.items.length }} {{ day.items.length === 1 ? 'ejercicio' : 'ejercicios' }} · ~{{
              estimateDayMinutes(day.items)
            }}
            min
          </template>
          <template v-else>Sin ejercicios todavía</template>
        </p>
        <template v-if="draft.days.length > 1">
          <button
            type="button"
            :class="iconButton"
            :disabled="dayIndex === 0"
            aria-label="Mover el día antes"
            @click="moveDay(-1)"
          >
            <ArrowLeft class="size-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            :class="iconButton"
            :disabled="dayIndex === draft.days.length - 1"
            aria-label="Mover el día después"
            @click="moveDay(1)"
          >
            <ArrowRight class="size-5" aria-hidden="true" />
          </button>
          <button type="button" :class="iconButton" aria-label="Quitar el día" @click="removeDay">
            <Trash2 class="size-5" aria-hidden="true" />
          </button>
        </template>
      </div>

      <div v-for="group in groups" :key="group.block">
        <h2 class="mb-1.5 text-sm font-medium text-stone-600 dark:text-stone-400">
          {{ ROUTINE_BLOCK_LABELS[group.block] }}
        </h2>
        <DraftBlockList
          :items="group.items"
          :label="ROUTINE_BLOCK_LABELS[group.block]"
          @move="(from, to) => move(group.block, from, to)"
          @open="openKey = $event"
        />
      </div>

      <BaseButton variant="secondary" block :disabled="dayIsFull" @click="picking = 'add'">
        <Plus class="size-5" aria-hidden="true" />
        {{ dayIsFull ? `Máximo ${ROUTINE_LIMITS.itemsPerDay} ejercicios` : 'Agregar ejercicios' }}
      </BaseButton>
    </section>

    <div
      class="fixed inset-x-0 bottom-0 z-20 border-t border-stone-200 bg-white/95 backdrop-blur dark:border-stone-800 dark:bg-stone-900/95"
    >
      <div
        class="mx-auto flex max-w-lg flex-col gap-2 px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]"
      >
        <AlertBox v-if="saveError" tone="danger">
          <p role="alert">{{ saveError }}</p>
          <button
            v-if="conflict"
            type="button"
            class="mt-1 min-h-11 font-semibold underline"
            @click="load"
          >
            Descartar mis cambios y recargar
          </button>
        </AlertBox>
        <BaseButton type="submit" block :loading="saving" :disabled="!dirty">
          Guardar rutina
        </BaseButton>
      </div>
    </div>
  </form>

  <ItemSheet
    v-if="openItem && !picking"
    :model-value="openItem"
    :can-move-up="openPosition.index > 0"
    :can-move-down="openPosition.index < openPosition.count - 1"
    @update:model-value="setItem"
    @move="move(openItem.block, openPosition.index, openPosition.index + $event)"
    @replace="picking = 'replace'"
    @remove="removeItem"
    @close="openKey = null"
  />
  <ExercisePicker
    v-if="picking"
    :used-ids="day?.items.map((i) => i.exerciseId) ?? []"
    :replacing="picking === 'replace' ? openItem?.exercise : undefined"
    @pick="pick"
    @close="picking = null"
  />
</template>
