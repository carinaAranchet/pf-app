<script setup lang="ts">
import type { RoutineDay } from '@pf/shared'
import { CircleCheck, Copy, History, Pencil, Play, Trash2 } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AlertBox from '@/components/AlertBox.vue'
import BaseButton from '@/components/BaseButton.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import ErrorRetry from '@/components/ErrorRetry.vue'
import RoutineDays from '@/components/routine/RoutineDays.vue'
import SubPageHeader from '@/components/SubPageHeader.vue'
import TrainingStatus from '@/components/training/TrainingStatus.vue'
import { ApiError } from '@/lib/api'
import { useRoutinesStore } from '@/stores/routines'
import { useTrainingStore } from '@/stores/training'

const route = useRoute()
const router = useRouter()
const store = useRoutinesStore()
const training = useTrainingStore()
const id = ref(String(route.params.id))
const routine = computed(() => store.details[id.value])
const error = ref('')
const actionError = ref('')
const busy = ref<'activate' | 'duplicate' | 'remove' | null>(null)
const confirmingRemove = ref(false)

const conflictCount = computed(
  () =>
    routine.value?.days.flatMap((d) => d.items).filter((i) => i.exercise.conflicts.length).length ??
    0,
)

async function load() {
  error.value = ''
  try {
    await store.loadDetail(id.value)
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'No pudimos cargar la rutina.'
  }
}
// Al duplicar se navega a otra rutina sin desmontar la pantalla.
watch(
  () => route.params.id,
  (value) => {
    if (route.name !== 'routine') return
    id.value = String(value)
    load()
  },
  { immediate: true },
)

async function run(action: NonNullable<typeof busy.value>, fn: () => Promise<unknown>) {
  if (busy.value) return
  busy.value = action
  actionError.value = ''
  try {
    await fn()
  } catch (e) {
    actionError.value = e instanceof ApiError ? e.message : 'Algo salió mal. Probá de nuevo.'
    window.scrollTo({ top: 0 })
  } finally {
    busy.value = null
    confirmingRemove.value = false
  }
}
async function startDay(day: RoutineDay) {
  if (!routine.value) return
  await training.start(routine.value, day)
  await router.push('/entrenamiento')
}
const activate = () => run('activate', () => store.activate(id.value))
const duplicate = () =>
  run('duplicate', async () => router.push(`/rutinas/${(await store.duplicate(id.value)).id}`))
const remove = () =>
  run('remove', async () => {
    await store.remove(id.value)
    await router.replace('/entrenar')
  })
</script>

<template>
  <SubPageHeader :title="routine?.name ?? 'Rutina'" back="/entrenar" />

  <ErrorRetry v-if="error && !routine" :message="error" @retry="load" />
  <div v-else-if="!routine" class="flex flex-col gap-3 px-5">
    <div
      v-for="i in 4"
      :key="i"
      class="h-20 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800"
    />
  </div>

  <div v-else class="flex flex-col gap-5 px-5 pb-8">
    <TrainingStatus />
    <AlertBox v-if="error" tone="warning">
      Estás viendo la última copia que cargamos. {{ error }}
    </AlertBox>
    <AlertBox v-if="actionError" tone="danger">{{ actionError }}</AlertBox>

    <div class="flex flex-col gap-3">
      <p
        v-if="routine.isActive"
        class="flex items-center gap-2 font-medium text-brand-700 dark:text-brand-300"
      >
        <CircleCheck class="size-5" aria-hidden="true" /> Es la rutina que estás siguiendo
      </p>
      <BaseButton v-else block :loading="busy === 'activate'" @click="activate">
        Seguir esta rutina
      </BaseButton>
      <RouterLink
        :to="`/rutinas/${routine.id}/editar`"
        class="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-stone-200 px-5 font-semibold transition-colors hover:bg-stone-300 dark:bg-stone-800 dark:hover:bg-stone-700"
      >
        <Pencil class="size-5" aria-hidden="true" /> Editar
      </RouterLink>
    </div>

    <AlertBox v-if="conflictCount" tone="warning" title="Revisá esta rutina">
      {{
        conflictCount === 1
          ? 'Un ejercicio puede no ser compatible'
          : `${conflictCount} ejercicios pueden no ser compatibles`
      }}
      con tus restricciones. Al editar podés sustituirlos por alternativas.
    </AlertBox>

    <RoutineDays :days="routine.days">
      <template #actions="{ day }">
        <BaseButton v-if="!training.active" block @click="startDay(day)">
          <Play class="size-5" aria-hidden="true" /> Empezar {{ day.name }}
        </BaseButton>
      </template>
    </RoutineDays>

    <div class="flex flex-col border-t border-stone-200 pt-3 dark:border-stone-800">
      <RouterLink
        :to="`/rutinas/${routine.id}/historial`"
        class="flex min-h-12 items-center gap-3 font-medium"
      >
        <History class="size-5 text-stone-500 dark:text-stone-400" aria-hidden="true" /> Historial
        de cambios
      </RouterLink>
      <button
        type="button"
        class="flex min-h-12 items-center gap-3 text-left font-medium disabled:opacity-60"
        :disabled="!!busy"
        @click="duplicate"
      >
        <Copy class="size-5 text-stone-500 dark:text-stone-400" aria-hidden="true" />
        {{ busy === 'duplicate' ? 'Duplicando…' : 'Duplicar' }}
      </button>
      <button
        type="button"
        class="flex min-h-12 items-center gap-3 text-left font-medium text-red-700 disabled:opacity-60 dark:text-red-300"
        :disabled="!!busy"
        @click="confirmingRemove = true"
      >
        <Trash2 class="size-5" aria-hidden="true" /> Eliminar
      </button>
    </div>
  </div>

  <BottomSheet
    v-if="confirmingRemove && routine"
    title="¿Eliminar la rutina?"
    @close="confirmingRemove = false"
  >
    <p class="text-stone-700 dark:text-stone-300">
      “{{ routine.name }}” va a dejar de aparecer en tus rutinas. No se puede deshacer.
    </p>
    <template #footer>
      <div class="flex gap-2">
        <BaseButton class="flex-1" variant="secondary" @click="confirmingRemove = false">
          Cancelar
        </BaseButton>
        <BaseButton class="flex-1" variant="danger" :loading="busy === 'remove'" @click="remove">
          Eliminar
        </BaseButton>
      </div>
    </template>
  </BottomSheet>
</template>
