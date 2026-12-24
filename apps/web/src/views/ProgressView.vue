<script setup lang="ts">
import { ChartLine } from 'lucide-vue-next'
import EmptyState from '@/components/EmptyState.vue'
import PageHeader from '@/components/PageHeader.vue'
</script>

<template>
  <PageHeader title="Progreso" subtitle="Tu evolución, semana a semana." />
  <EmptyState
    :icon="ChartLine"
    title="Todavía no hay datos"
    description="Cuando registres tus primeras sesiones vas a ver acá tus gráficos de carga y frecuencia."
  />
</template>
