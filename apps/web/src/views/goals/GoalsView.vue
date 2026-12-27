<script setup lang="ts">
import type { Goal } from '@pf/shared'
import { Plus, Target } from 'lucide-vue-next'
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import BaseButton from '@/components/BaseButton.vue'
import EmptyState from '@/components/EmptyState.vue'
import ErrorRetry from '@/components/ErrorRetry.vue'
import FormError from '@/components/FormError.vue'
import GoalCard from '@/components/goals/GoalCard.vue'
import SubPageHeader from '@/components/SubPageHeader.vue'
import { useAction } from '@/composables/useAction'
import { useToday } from '@/composables/useToday'
import { useGoalsStore } from '@/stores/goals'

const store = useGoalsStore()
const router = useRouter()
const today = useToday()
const loading = useAction()
const action = useAction()
const load = () => loading.run(store.load)
onMounted(load)

const groups = computed(() => {
  const of = (...status: Goal['status'][]) =>
    (store.goals ?? []).filter((g) => status.includes(g.status))
  return [
    { title: 'En curso', goals: of('active') },
    { title: 'En pausa', goals: of('paused') },
    { title: 'Terminados', goals: of('completed', 'cancelled') },
  ].filter((g) => g.goals.length)
})
</script>

<template>
  <SubPageHeader title="Objetivos" subtitle="Lo que querés lograr, a tu ritmo." back="/progreso" />
  <div class="flex flex-col gap-5 px-5 pb-8">
    <ErrorRetry
      v-if="loading.error.value && !store.goals"
      :message="loading.error.value"
      @retry="load"
    />
    <template v-else-if="!store.goals">
      <div
        v-for="i in 3"
        :key="i"
        class="h-24 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800"
      />
    </template>
    <template v-else>
      <BaseButton block @click="router.push('/objetivos/nuevo')">
        <Plus class="size-5" aria-hidden="true" /> Nuevo objetivo
      </BaseButton>
      <EmptyState
        v-if="!store.goals.length"
        class="mx-0!"
        :icon="Target"
        title="Todavía no tenés objetivos"
        description="Podés empezar por algo chico, como moverte dos días por semana."
      />
      <section v-for="group in groups" :key="group.title" :aria-label="group.title">
        <h2 class="mb-2 font-semibold">{{ group.title }}</h2>
        <ul class="flex flex-col gap-2">
          <li v-for="g in group.goals" :key="g.id">
            <GoalCard
              :goal="g"
              :today="today"
              :busy="action.busy.value"
              @toggle="action.run(() => store.toggleDay(g, today))"
            />
          </li>
        </ul>
      </section>
      <FormError :message="action.error.value" />
    </template>
  </div>
</template>
