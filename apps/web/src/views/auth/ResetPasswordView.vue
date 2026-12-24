<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import AuthLayout from '@/components/AuthLayout.vue'
import BaseButton from '@/components/BaseButton.vue'
import TextField from '@/components/TextField.vue'
import { authErrorMessage } from '@/lib/auth-errors'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const auth = useAuthStore()
const password = ref('')
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  if (password.value.length < 8) {
    error.value = 'La contraseña tiene que tener al menos 8 caracteres.'
    return
  }
  loading.value = true
  const { error: err } = await supabase.auth.updateUser({ password: password.value })
  loading.value = false
  if (err) {
    error.value = authErrorMessage(err)
    return
  }
  auth.recovering = false
  await router.replace('/')
}
</script>

<template>
  <AuthLayout title="Nueva contraseña" subtitle="Elegí una contraseña que no uses en otro lado.">
    <p v-if="!auth.isAuthenticated" class="text-center text-stone-600 dark:text-stone-400">
      El link venció o ya se usó.
      <RouterLink to="/recuperar" class="font-semibold text-brand-700 dark:text-brand-300"
        >Pedí uno nuevo</RouterLink
      >.
    </p>
    <form v-else class="flex flex-col gap-4" novalidate @submit.prevent="submit">
      <TextField
        v-model="password"
        label="Nueva contraseña"
        type="password"
        autocomplete="new-password"
        hint="Mínimo 8 caracteres."
        :minlength="8"
        required
      />
      <p
        v-if="error"
        class="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
        role="alert"
      >
        {{ error }}
      </p>
      <BaseButton type="submit" block :loading="loading">Guardar contraseña</BaseButton>
    </form>
  </AuthLayout>
</template>
