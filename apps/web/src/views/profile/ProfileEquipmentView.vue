<script setup lang="ts">
import type { Equipment } from '@pf/shared'
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import BaseButton from '@/components/BaseButton.vue'
import EquipmentPicker from '@/components/profile/EquipmentPicker.vue'
import SubPageHeader from '@/components/SubPageHeader.vue'
import { ApiError } from '@/lib/api'
import { useProfileStore } from '@/stores/profile'

const store = useProfileStore()
const router = useRouter()
const equipment = ref<Equipment[]>([])
const saving = ref(false)
const error = ref('')

onMounted(async () => {
  equipment.value = [...(await store.load()).equipment]
})

async function save() {
  error.value = ''
  saving.value = true
  try {
    await store.setEquipment(equipment.value)
    router.back()
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'No pudimos guardar. Probá de nuevo.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <SubPageHeader
    title="Equipamiento"
    subtitle="Lo que tenés disponible para entrenar."
    back="/perfil"
  />
  <div class="flex flex-col gap-6 px-5 pb-8">
    <EquipmentPicker v-model="equipment" />
    <p
      v-if="error"
      class="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
      role="alert"
    >
      {{ error }}
    </p>
    <BaseButton block :loading="saving" @click="save">Guardar</BaseButton>
  </div>
</template>
