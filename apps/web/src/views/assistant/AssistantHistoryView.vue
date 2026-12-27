<script setup lang="ts">
import type { ConversationSummary } from '@pf/shared'
import { MessagesSquare, Trash2 } from 'lucide-vue-next'
import { onMounted, ref } from 'vue'
import EmptyState from '@/components/EmptyState.vue'
import ErrorRetry from '@/components/ErrorRetry.vue'
import SubPageHeader from '@/components/SubPageHeader.vue'
import { ApiError } from '@/lib/api'
import { formatDay, localDay } from '@/lib/format'
import { useAssistantStore } from '@/stores/assistant'

const store = useAssistantStore()
const conversations = ref<ConversationSummary[] | null>(null)
const error = ref('')
const actionError = ref('')
const busy = ref(false)

async function load() {
  error.value = ''
  try {
    conversations.value = await store.list()
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'No pudimos cargar tus conversaciones.'
  }
}
onMounted(load)

async function remove(conversation?: ConversationSummary) {
  const question = conversation
    ? `¿Borrar “${conversation.title}”?`
    : '¿Borrar todas las conversaciones? No se puede deshacer.'
  if (busy.value || !window.confirm(question)) return
  busy.value = true
  actionError.value = ''
  try {
    await store.remove(conversation?.id)
    conversations.value = conversation
      ? conversations.value!.filter((c) => c.id !== conversation.id)
      : []
  } catch (e) {
    actionError.value = e instanceof ApiError ? e.message : 'No pudimos borrar. Probá de nuevo.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <SubPageHeader title="Conversaciones" back="/asistente" />
  <div class="flex flex-col gap-3 px-5 pb-8">
    <p v-if="actionError" class="text-sm text-red-700 dark:text-red-300" role="alert">
      {{ actionError }}
    </p>
    <ErrorRetry v-if="error" :message="error" @retry="load" />
    <div
      v-else-if="!conversations"
      class="h-40 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800"
    />
    <EmptyState
      v-else-if="!conversations.length"
      class="mx-0!"
      :icon="MessagesSquare"
      title="No hay conversaciones"
      description="Lo que hables con el asistente queda guardado acá."
    />
    <template v-else>
      <ul class="divide-y divide-stone-200 dark:divide-stone-800">
        <li v-for="c in conversations" :key="c.id" class="flex items-center gap-2">
          <RouterLink :to="`/asistente/${c.id}`" class="min-w-0 flex-1 py-3">
            <span class="block truncate font-medium">{{ c.title }}</span>
            <span class="block text-sm text-stone-600 dark:text-stone-400">
              {{ formatDay(localDay(c.updatedAt), { day: 'numeric', month: 'long' }) }}
            </span>
          </RouterLink>
          <button
            type="button"
            class="flex size-12 shrink-0 items-center justify-center rounded-xl text-stone-600 hover:text-red-600 dark:text-stone-400"
            :aria-label="`Borrar “${c.title}”`"
            :disabled="busy"
            @click="remove(c)"
          >
            <Trash2 class="size-5" aria-hidden="true" />
          </button>
        </li>
      </ul>
      <button
        type="button"
        class="min-h-12 self-center px-4 font-medium text-red-700 dark:text-red-300"
        :disabled="busy"
        @click="remove()"
      >
        Borrar todas
      </button>
    </template>
  </div>
</template>
