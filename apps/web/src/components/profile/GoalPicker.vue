<script setup lang="ts">
import { TRAINING_GOAL_LABELS, TRAINING_GOALS, type TrainingGoal } from '@pf/shared'
import ChoiceCard from '@/components/ChoiceCard.vue'

const model = defineModel<TrainingGoal | null>({ required: true })
</script>

<template>
  <div role="radiogroup" aria-label="Objetivo principal" class="flex flex-col gap-2">
    <ChoiceCard
      v-for="goal in TRAINING_GOALS"
      :key="goal"
      :label="TRAINING_GOAL_LABELS[goal].label"
      :hint="TRAINING_GOAL_LABELS[goal].hint"
      :selected="model === goal"
      @select="model = goal"
    />
  </div>
</template>
