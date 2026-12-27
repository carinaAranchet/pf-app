<script setup lang="ts">
import { ASSISTANT_LIMITS } from '@pf/shared'
import { History, LoaderCircle, SendHorizontal, Sparkles, SquarePen } from 'lucide-vue-next'
import { nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ChatMessage from '@/components/assistant/ChatMessage.vue'
import RichText from '@/components/assistant/RichText.vue'
import ErrorRetry from '@/components/ErrorRetry.vue'
import { ApiError } from '@/lib/api'
import { useAssistantStore } from '@/stores/assistant'
import { useRoutinesStore } from '@/stores/routines'

const store = useAssistantStore()
const routines = useRoutinesStore()
const route = useRoute()
const router = useRouter()
const text = ref('')
const loading = ref(false)
const loadError = ref('')
const end = ref<HTMLElement | null>(null)

const suggestions = [
  '¿Qué entreno hoy?',
  '¿Cómo vengo con los entrenamientos?',
  routines.active ? 'Cambiame un ejercicio de la rutina' : 'Armame una rutina',
  'Un ejercicio para el abdomen',
]

async function open() {
  if (route.name !== 'assistant') return
  const id = String(route.params.id ?? '')
  loadError.value = ''
  if (!id) {
    // Al volver a la pestaña, sigue la conversación que estaba abierta.
    if (store.messages.length) await router.replace(`/asistente/${store.conversationId}`)
    return
  }
  loading.value = true
  try {
    await store.open(id)
  } catch (e) {
    store.start()
    if (e instanceof ApiError && [400, 404].includes(e.status)) await router.replace('/asistente')
    else loadError.value = e instanceof ApiError ? e.message : 'No pudimos cargarla.'
  } finally {
    loading.value = false
  }
  scrollToEnd()
}
watch(() => route.params.id, open, { immediate: true })

function scrollToEnd() {
  void nextTick(() => end.value?.scrollIntoView({ block: 'end' }))
}
// Acompaña la respuesta mientras se escribe, salvo que haya subido a leer.
watch(
  () => [store.partial, store.status, store.messages.length],
  () => {
    const distance = document.documentElement.scrollHeight - window.scrollY - window.innerHeight
    if (distance < 200) scrollToEnd()
  },
)

async function send(message = text.value.trim()) {
  if (!message || store.sending) return
  text.value = ''
  const sent = store.send(message)
  scrollToEnd()
  if (!(await sent)) {
    text.value ||= message
    return
  }
  if (route.name === 'assistant' && route.params.id !== store.conversationId) {
    if (store.messages.length) await router.replace(`/asistente/${store.conversationId}`)
  }
}
function startNew() {
  store.start()
  void router.push('/asistente')
}
/** En la compu Enter envía; en el celular hace un renglón nuevo, como en cualquier chat. */
function onEnter(event: KeyboardEvent) {
  if (event.shiftKey || event.isComposing || matchMedia('(pointer: coarse)').matches) return
  event.preventDefault()
  void send()
}
</script>

<template>
  <header class="flex items-center gap-1 px-5 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-4">
    <h1 class="flex-1 text-2xl font-bold tracking-tight">Asistente</h1>
    <button
      v-if="store.messages.length"
      type="button"
      aria-label="Nueva conversación"
      class="flex size-12 items-center justify-center rounded-xl text-brand-700 dark:text-brand-300"
      @click="startNew"
    >
      <SquarePen class="size-6" aria-hidden="true" />
    </button>
    <RouterLink
      to="/asistente/historial"
      aria-label="Conversaciones anteriores"
      class="flex size-12 items-center justify-center rounded-xl text-brand-700 dark:text-brand-300"
    >
      <History class="size-6" aria-hidden="true" />
    </RouterLink>
  </header>

  <ErrorRetry v-if="loadError" :message="loadError" @retry="open" />
  <div v-else-if="loading && !store.messages.length" class="flex flex-col gap-3 px-5">
    <div
      v-for="i in 3"
      :key="i"
      class="h-20 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800"
    />
  </div>

  <section v-else-if="!store.messages.length" class="px-5">
    <div class="mb-6 flex flex-col items-center gap-3 pt-4 text-center">
      <div
        class="rounded-full bg-brand-50 p-3 text-brand-600 dark:bg-brand-950 dark:text-brand-300"
      >
        <Sparkles class="size-7" aria-hidden="true" />
      </div>
      <h2 class="text-lg font-semibold">¿En qué te ayudo?</h2>
      <p class="text-stone-600 dark:text-stone-400">
        Conozco tu objetivo, tus restricciones y tu rutina. Si propongo un cambio, decidís vos.
      </p>
    </div>
    <ul class="flex flex-col gap-2">
      <li v-for="s in suggestions" :key="s">
        <button
          type="button"
          class="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-left font-medium transition-colors hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:hover:bg-stone-800"
          @click="send(s)"
        >
          {{ s }}
        </button>
      </li>
    </ul>
    <p class="mt-6 text-sm text-stone-600 dark:text-stone-400">
      Es una inteligencia artificial y puede equivocarse. No reemplaza a un profesional. No le
      enviamos tu nombre ni tu email.
    </p>
  </section>

  <div v-else role="log" :aria-busy="store.sending" class="flex flex-col gap-4 px-5">
    <ChatMessage v-for="m in store.messages" :key="m.id" :message="m" />
    <div
      v-if="store.partial"
      class="mr-6 self-start rounded-2xl rounded-bl-sm bg-white px-4 py-3 shadow-sm dark:bg-stone-900"
    >
      <RichText :text="store.partial" />
    </div>
    <p
      v-else-if="store.sending"
      class="flex items-center gap-2 text-stone-600 dark:text-stone-400"
      role="status"
    >
      <LoaderCircle class="size-5 animate-spin" aria-hidden="true" />
      {{ store.status || 'Pensando…' }}
    </p>
  </div>
  <div ref="end" class="h-32 scroll-mb-20" />

  <form
    class="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 mx-auto max-w-lg border-t border-stone-200 bg-stone-50 px-3 py-2 dark:border-stone-800 dark:bg-stone-950"
    @submit.prevent="send()"
  >
    <p
      v-if="store.error"
      class="mb-2 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
      role="alert"
    >
      {{ store.error }}
    </p>
    <p
      v-else-if="store.remaining !== null && store.remaining <= 5"
      class="mb-2 px-1 text-sm text-stone-600 dark:text-stone-400"
    >
      {{
        store.remaining === 0
          ? 'Era tu último mensaje de hoy.'
          : store.remaining === 1
            ? 'Te queda 1 mensaje hoy.'
            : `Te quedan ${store.remaining} mensajes hoy.`
      }}
    </p>
    <div class="flex items-end gap-2">
      <textarea
        v-model="text"
        rows="1"
        :maxlength="ASSISTANT_LIMITS.messageLength"
        aria-label="Mensaje"
        placeholder="Escribí tu consulta"
        class="field-sizing-content max-h-32 min-h-12 flex-1 resize-none rounded-xl border border-stone-300 bg-white px-4 py-3 text-base focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-stone-700 dark:bg-stone-900"
        @keydown.enter="onEnter"
      />
      <button
        type="submit"
        aria-label="Enviar"
        :disabled="!text.trim() || store.sending"
        class="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white transition-colors hover:bg-brand-700 disabled:opacity-50"
      >
        <SendHorizontal class="size-5" aria-hidden="true" />
      </button>
    </div>
  </form>
</template>
