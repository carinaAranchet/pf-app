<script setup lang="ts">
import { Sparkles } from 'lucide-vue-next'
import EmptyState from '@/components/EmptyState.vue'
import PageHeader from '@/components/PageHeader.vue'
</script>

<template>
  <PageHeader title="Asistente" subtitle="Tu entrenador digital." />
  <EmptyState
    :icon="Sparkles"
    title="El asistente está en camino"
    description="Va a conocer tu perfil, tus objetivos y tus restricciones para ayudarte mejor."
  />
</template>
