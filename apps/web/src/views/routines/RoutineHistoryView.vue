<script setup lang="ts">
import type { RoutineDetail, RoutineVersionSummary } from '@pf/shared'
import { ChevronRight } from 'lucide-vue-next'
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AlertBox from '@/components/AlertBox.vue'
import BaseButton from '@/components/BaseButton.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import ErrorRetry from '@/components/ErrorRetry.vue'
import RoutineDays from '@/components/routine/RoutineDays.vue'
import SubPageHeader from '@/components/SubPageHeader.vue'
import { ApiError } from '@/lib/api'
import { useRoutinesStore } from '@/stores/routines'

const id = String(useRoute().params.id)
const router = useRouter()
const store = useRoutinesStore()
const versions = ref<RoutineVersionSummary[] | null>(null)
const selected = ref<RoutineDetail | null>(null)
const error = ref('')
const actionError = ref('')
const restoring = ref(false)

const message = (e: unknown) =>
  e instanceof ApiError ? e.message : 'Algo salió mal. Probá de nuevo.'

async function load() {
  error.value = ''
  try {
    versions.value = await store.listVersions(id)
  } catch (e) {
    error.value = message(e)
  }
}
onMounted(load)

async function open(version: number) {
  actionError.value = ''
  try {
    selected.value = await store.getVersion(id, version)
  } catch (e) {
    actionError.value = message(e)
  }
}

async function restore() {
  if (!selected.value || restoring.value) return
  restoring.value = true
  try {
    await store.restore(id, selected.value.version)
    if (window.history.state?.back === `/rutinas/${id}`) router.back()
    else await router.replace(`/rutinas/${id}`)
  } catch (e) {
    actionError.value = message(e)
    selected.value = null
  } finally {
    restoring.value = false
  }
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('es-AR', { dateStyle: 'medium', timeStyle: 'short' })
</script>

<template>
  <SubPageHeader
    title="Historial"
    subtitle="Cada vez que cambiás la rutina guardamos la versión anterior."
    :back="`/rutinas/${id}`"
  />
  <div class="px-5 pb-8">
    <AlertBox v-if="actionError" class="mb-3" tone="danger">{{ actionError }}</AlertBox>
    <ErrorRetry v-if="error" :message="error" @retry="load" />
    <div
      v-else-if="!versions"
      class="h-20 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800"
    />
    <ul v-else class="flex flex-col gap-2">
      <li v-for="(v, i) in versions" :key="v.version">
        <button
          type="button"
          class="flex min-h-16 w-full items-center gap-3 rounded-2xl bg-white p-4 text-left shadow-sm transition-colors hover:bg-stone-50 dark:bg-stone-900 dark:hover:bg-stone-800"
          @click="open(v.version)"
        >
          <span class="flex-1">
            <span class="block font-semibold">
              Versión {{ v.version }}{{ i === 0 ? ' (actual)' : '' }}
            </span>
            <span class="block text-sm text-stone-600 dark:text-stone-400">
              {{ formatDate(v.createdAt) }} · {{ v.dayCount }}
              {{ v.dayCount === 1 ? 'día' : 'días' }} · {{ v.exerciseCount }}
              {{ v.exerciseCount === 1 ? 'ejercicio' : 'ejercicios' }}
            </span>
          </span>
          <ChevronRight class="size-5 text-stone-400" aria-hidden="true" />
        </button>
      </li>
    </ul>
  </div>

  <BottomSheet v-if="selected" :title="`Versión ${selected.version}`" @close="selected = null">
    <RoutineDays :days="selected.days" />
    <template v-if="selected.version !== selected.currentVersion" #footer>
      <BaseButton block :loading="restoring" @click="restore">Volver a esta versión</BaseButton>
    </template>
  </BottomSheet>
</template>
