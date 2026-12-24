<script setup lang="ts">
import { Dumbbell } from 'lucide-vue-next'
import EmptyState from '@/components/EmptyState.vue'
import PageHeader from '@/components/PageHeader.vue'
</script>

<template>
  <PageHeader title="Entrenar" subtitle="Tus rutinas y sesiones." />
  <EmptyState
    :icon="Dumbbell"
    title="Acá vas a ver tus rutinas"
    description="Crear rutinas y registrar sesiones llega en las próximas fases."
  />
</template>
