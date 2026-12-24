<script setup lang="ts">
import { ref } from 'vue'
import AuthLayout from '@/components/AuthLayout.vue'
import BaseButton from '@/components/BaseButton.vue'
import TextField from '@/components/TextField.vue'
import { authErrorMessage } from '@/lib/auth-errors'
import { supabase } from '@/lib/supabase'

const email = ref('')
const error = ref('')
const loading = ref(false)
const sent = ref(false)

async function submit() {
  error.value = ''
  loading.value = true
  const { error: err } = await supabase.auth.resetPasswordForEmail(email.value.trim(), {
    redirectTo: `${window.location.origin}/restablecer`,
  })
  loading.value = false
  // Por seguridad no revelamos si el email existe: mostramos el mismo mensaje.
  if (err && err.code?.startsWith('over_')) error.value = authErrorMessage(err)
  else sent.value = true
}
</script>

<template>
  <AuthLayout
    title="Recuperar contraseña"
    :subtitle="sent ? '' : 'Te mandamos un link para crear una nueva.'"
  >
    <p
      v-if="sent"
      class="rounded-xl bg-brand-50 px-4 py-3 text-center text-brand-800 dark:bg-brand-950 dark:text-brand-200"
      role="status"
    >
      Si hay una cuenta con <strong>{{ email }}</strong>, vas a recibir un email en unos minutos.
    </p>
    <form v-else class="flex flex-col gap-4" novalidate @submit.prevent="submit">
      <TextField v-model="email" label="Email" type="email" autocomplete="email" required />
      <p
        v-if="error"
        class="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
        role="alert"
      >
        {{ error }}
      </p>
      <BaseButton type="submit" block :loading="loading">Enviar link</BaseButton>
    </form>
    <template #footer>
      <RouterLink to="/ingresar" class="font-semibold text-brand-700 dark:text-brand-300"
        >Volver a ingresar</RouterLink
      >
    </template>
  </AuthLayout>
</template>
