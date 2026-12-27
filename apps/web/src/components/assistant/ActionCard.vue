<script setup lang="ts">
import type { AssistantAction } from '@pf/shared'
import { ChevronRight, CircleCheck, CircleX } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import { ApiError } from '@/lib/api'
import { useAssistantStore } from '@/stores/assistant'

/** Cambio propuesto por la IA. No se aplica hasta que el usuario confirma (RF-049). */
const props = defineProps<{ action: AssistantAction }>()
const store = useAssistantStore()
const busy = ref<'confirm' | 'discard' | null>(null)
const error = ref('')

const link = computed(() => {
  switch (props.action.kind) {
    case 'create_goal':
      return { to: '/objetivos', label: 'Ver mis objetivos' }
    case 'log_meal':
      return { to: '/comidas', label: 'Ver mis comidas' }
    case 'create_reminder':
      return { to: '/recordatorios', label: 'Ver mis recordatorios' }
    default:
      return props.action.routineId
        ? { to: `/rutinas/${props.action.routineId}`, label: 'Ver la rutina' }
        : null
  }
})

async function resolve(decision: 'confirm' | 'discard') {
  if (busy.value) return
  busy.value = decision
  error.value = ''
  try {
    await store.resolve(props.action, decision)
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'Algo salió mal. Probá de nuevo.'
  } finally {
    busy.value = null
  }
}
</script>

<template>
  <section
    :aria-label="action.title"
    class="rounded-2xl border-2 bg-white p-4 dark:bg-stone-900"
    :class="
      action.status === 'pending'
        ? 'border-brand-600 dark:border-brand-400'
        : 'border-stone-200 dark:border-stone-800'
    "
  >
    <h3 class="font-semibold">{{ action.title }}</h3>
    <ul class="mt-2 mb-4 flex list-disc flex-col gap-1 pl-5 text-sm">
      <li v-for="(change, i) in action.changes" :key="i">{{ change }}</li>
    </ul>

    <div v-if="action.status === 'pending'" class="grid grid-cols-2 gap-2">
      <BaseButton
        variant="secondary"
        :loading="busy === 'discard'"
        :disabled="!!busy"
        @click="resolve('discard')"
      >
        Descartar
      </BaseButton>
      <BaseButton :loading="busy === 'confirm'" :disabled="!!busy" @click="resolve('confirm')">
        Confirmar
      </BaseButton>
    </div>
    <template v-else>
      <p class="flex items-center gap-2 font-medium" role="status">
        <component
          :is="action.status === 'confirmed' ? CircleCheck : CircleX"
          class="size-5 shrink-0"
          :class="action.status === 'confirmed' ? 'text-brand-600 dark:text-brand-400' : ''"
          aria-hidden="true"
        />
        {{
          {
            confirmed: 'Listo, quedó aplicado',
            discarded: 'Descartada',
            expired: 'Ya no se puede aplicar',
          }[action.status]
        }}
      </p>
      <RouterLink
        v-if="action.status === 'confirmed' && link"
        :to="link.to"
        class="-mb-2 flex min-h-12 items-center justify-between font-medium text-brand-700 dark:text-brand-300"
      >
        {{ link.label }} <ChevronRight class="size-5" aria-hidden="true" />
      </RouterLink>
    </template>
    <p v-if="error" class="mt-3 text-sm text-red-700 dark:text-red-300" role="alert">{{ error }}</p>
  </section>
</template>
