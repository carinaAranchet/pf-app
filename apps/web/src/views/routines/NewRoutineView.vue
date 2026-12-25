<script setup lang="ts">
import { DIFFICULTY_LABELS, ROUTINE_TEMPLATES } from '@pf/shared'
import { ChevronRight, PencilRuler } from 'lucide-vue-next'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import AlertBox from '@/components/AlertBox.vue'
import BaseButton from '@/components/BaseButton.vue'
import SubPageHeader from '@/components/SubPageHeader.vue'
import { ApiError } from '@/lib/api'
import { useRoutinesStore } from '@/stores/routines'

const router = useRouter()
const store = useRoutinesStore()
const creating = ref<string | null>(null)
const error = ref('')

async function createFrom(templateId: string) {
  if (creating.value) return
  creating.value = templateId
  error.value = ''
  try {
    const routine = await store.createFromTemplate(templateId)
    await router.replace(`/rutinas/${routine.id}`)
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'No pudimos crear la rutina.'
    window.scrollTo({ top: 0 })
  } finally {
    creating.value = null
  }
}
</script>

<template>
  <SubPageHeader title="Nueva rutina" back="/entrenar" />
  <div class="flex flex-col gap-6 px-5 pb-8">
    <AlertBox v-if="error" tone="danger">{{ error }}</AlertBox>

    <RouterLink
      to="/rutinas/nueva/editar"
      replace
      class="flex items-center gap-4 rounded-2xl bg-white p-5 shadow-sm transition-colors hover:bg-stone-50 dark:bg-stone-900 dark:hover:bg-stone-800"
    >
      <div class="rounded-xl bg-brand-50 p-3 text-brand-600 dark:bg-brand-950 dark:text-brand-300">
        <PencilRuler class="size-6" aria-hidden="true" />
      </div>
      <div class="flex-1">
        <p class="font-semibold">Armarla desde cero</p>
        <p class="text-sm text-stone-600 dark:text-stone-400">Elegís los días y los ejercicios</p>
      </div>
      <ChevronRight class="size-5 text-stone-400" aria-hidden="true" />
    </RouterLink>

    <section>
      <h2 class="mb-1 text-lg font-semibold">O empezá con una plantilla</h2>
      <p class="mb-3 text-sm text-stone-600 dark:text-stone-400">
        Después podés cambiar todo. Si algo no es compatible con tus restricciones, te lo marcamos.
      </p>
      <ul class="flex flex-col gap-3">
        <li
          v-for="t in ROUTINE_TEMPLATES"
          :key="t.id"
          class="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900"
        >
          <h3 class="font-semibold">{{ t.name }}</h3>
          <p class="mt-1 text-sm text-stone-600 dark:text-stone-400">{{ t.description }}</p>
          <p class="mt-2 mb-4 text-sm font-medium">
            {{ t.days.length }} días · {{ DIFFICULTY_LABELS[t.level] }}
          </p>
          <BaseButton
            variant="secondary"
            block
            :loading="creating === t.id"
            :disabled="!!creating"
            :aria-label="`Usar esta plantilla: ${t.name}`"
            @click="createFrom(t.id)"
          >
            Usar esta plantilla
          </BaseButton>
        </li>
      </ul>
    </section>
  </div>
</template>
