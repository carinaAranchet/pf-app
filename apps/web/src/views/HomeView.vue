<script setup lang="ts">
import type { MeResponse } from '@pf/shared'
import { CalendarPlus, Sparkles, WifiOff } from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import EmptyState from '@/components/EmptyState.vue'
import PageHeader from '@/components/PageHeader.vue'
import { api, ApiError } from '@/lib/api'

const me = ref<MeResponse | null>(null)
const loading = ref(true)
const error = ref('')

const greeting = computed(() => {
  const h = new Date().getHours()
  const base = h < 12 ? 'Buen día' : h < 20 ? 'Buenas tardes' : 'Buenas noches'
  const name = me.value?.profile.displayName
  return name ? `${base}, ${name}` : base
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    me.value = await api<MeResponse>('/v1/me')
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'Algo salió mal.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <PageHeader :title="greeting" subtitle="Esto es lo que tenés para hoy." />

  <div
    v-if="error"
    class="mx-5 mb-4 flex items-center gap-3 rounded-2xl bg-amber-50 p-4 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
    role="alert"
  >
    <WifiOff class="size-5 shrink-0" aria-hidden="true" />
    <p class="flex-1 text-sm">{{ error }}</p>
    <BaseButton variant="ghost" @click="load">Reintentar</BaseButton>
  </div>

  <section aria-labelledby="next-session" class="mb-6">
    <h2 id="next-session" class="sr-only">Próximo entrenamiento</h2>
    <div
      v-if="loading"
      class="mx-5 h-44 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800"
    />
    <EmptyState
      v-else
      :icon="CalendarPlus"
      title="Todavía no tenés una rutina"
      description="Muy pronto vas a poder armar tu rutina o pedirle una propuesta al asistente."
    />
  </section>

  <section class="mx-5">
    <RouterLink
      to="/asistente"
      class="flex items-center gap-4 rounded-2xl bg-brand-600 p-5 text-white shadow-sm transition-colors hover:bg-brand-700"
    >
      <Sparkles class="size-8 shrink-0" aria-hidden="true" />
      <div>
        <p class="font-semibold">Preguntale al asistente</p>
        <p class="text-sm text-brand-100">Ejercicios, técnica, recuperación y más.</p>
      </div>
    </RouterLink>
  </section>
</template>
