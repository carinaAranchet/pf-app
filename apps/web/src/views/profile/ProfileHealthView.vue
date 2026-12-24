<script setup lang="ts">
import { onMounted } from 'vue'
import RestrictionsEditor from '@/components/profile/RestrictionsEditor.vue'
import SubPageHeader from '@/components/SubPageHeader.vue'
import { useProfileStore } from '@/stores/profile'

const store = useProfileStore()
onMounted(() => store.load())
</script>

<template>
  <SubPageHeader
    title="Lesiones y restricciones"
    subtitle="Las usamos para avisarte si un ejercicio puede no ser compatible."
    back="/perfil"
  />
  <div class="px-5 pb-8">
    <RestrictionsEditor />
  </div>
</template>
