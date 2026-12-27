<script setup lang="ts">
import { ref, useId } from 'vue'
import { useRouter } from 'vue-router'
import AlertBox from '@/components/AlertBox.vue'
import BaseButton from '@/components/BaseButton.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import FormError from '@/components/FormError.vue'
import TextField from '@/components/TextField.vue'
import { useAction } from '@/composables/useAction'
import { useAuthStore } from '@/stores/auth'

defineEmits<{ close: [] }>()
const auth = useAuthStore()
const router = useRouter()
const id = useId()
const password = ref('')
const { busy, error, run } = useAction()

async function submit() {
  if (!password.value) {
    error.value = 'Escribí tu contraseña.'
    return
  }
  if (await run(() => auth.deleteAccount(password.value))) {
    await router.replace({ name: 'login', query: { borrada: '1' } })
  }
}
</script>

<template>
  <BottomSheet title="Borrar la cuenta" @close="$emit('close')">
    <form :id="id" class="flex flex-col gap-4" novalidate @submit.prevent="submit">
      <AlertBox tone="danger" title="No se puede deshacer">
        Se borran tu perfil, rutinas, entrenamientos, objetivos, comidas y conversaciones. Si querés
        conservarlos, descargá antes tus datos.
      </AlertBox>
      <TextField
        v-model="password"
        type="password"
        label="Tu contraseña, para confirmar"
        autocomplete="current-password"
      />
      <FormError :message="error" />
    </form>
    <template #footer>
      <BaseButton type="submit" variant="danger" :form="id" block :loading="busy">
        Borrar mi cuenta
      </BaseButton>
    </template>
  </BottomSheet>
</template>
