<script setup lang="ts">
import type { AssistantMessage } from '@pf/shared'
import AlertBox from '@/components/AlertBox.vue'
import ExerciseCard from '@/components/exercise/ExerciseCard.vue'
import ActionCard from './ActionCard.vue'
import RichText from './RichText.vue'

defineProps<{ message: AssistantMessage }>()
</script>

<template>
  <p
    v-if="message.role === 'user'"
    class="ml-10 self-end rounded-2xl rounded-br-sm bg-brand-600 px-4 py-3 wrap-anywhere whitespace-pre-wrap text-white"
  >
    <span class="sr-only">Vos: </span>{{ message.content }}
  </p>
  <div v-else class="flex flex-col gap-3">
    <AlertBox v-if="message.notice === 'emergency'" tone="danger" title="Puede ser urgente">
      <RichText :text="message.content" />
      <div class="mt-3 grid grid-cols-2 gap-2">
        <a
          v-for="number in ['107', '911']"
          :key="number"
          :href="`tel:${number}`"
          class="flex min-h-12 items-center justify-center rounded-xl bg-red-600 font-semibold text-white"
        >
          Llamar al {{ number }}
        </a>
      </div>
    </AlertBox>
    <div
      v-else
      class="mr-6 self-start rounded-2xl rounded-bl-sm bg-white px-4 py-3 shadow-sm dark:bg-stone-900"
    >
      <span class="sr-only">Asistente: </span>
      <RichText :text="message.content" />
    </div>
    <ActionCard v-if="message.action" :action="message.action" />
    <ul v-if="message.exercises.length" aria-label="Ejercicios" class="flex flex-col gap-2">
      <li v-for="e in message.exercises" :key="e.id"><ExerciseCard :exercise="e" /></li>
    </ul>
    <AlertBox v-if="message.notice === 'professional'" tone="info">
      Es una orientación general. Por dolor, lesiones o temas de salud, consultá a un profesional.
    </AlertBox>
  </div>
</template>
