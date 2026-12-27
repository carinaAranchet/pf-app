<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AuthLayout from '@/components/AuthLayout.vue'
import BaseButton from '@/components/BaseButton.vue'
import TextField from '@/components/TextField.vue'
import { authErrorMessage } from '@/lib/auth-errors'
import { shouldSuggestInstall } from '@/lib/install'
import { supabase } from '@/lib/supabase'

const router = useRouter()
const route = useRoute()
const email = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)
// Conviene instalar antes de ingresar: la app instalada puede pedir la cuenta otra vez.
const suggestInstall = shouldSuggestInstall()

async function submit() {
  error.value = ''
  loading.value = true
  const { error: err } = await supabase.auth.signInWithPassword({
    email: email.value.trim(),
    password: password.value,
  })
  loading.value = false
  if (err) {
    error.value = authErrorMessage(err)
    return
  }
  const redirect =
    typeof route.query.r === 'string' && route.query.r.startsWith('/') ? route.query.r : '/'
  await router.replace(redirect)
}
</script>

<template>
  <AuthLayout title="¡Hola de nuevo!" subtitle="Ingresá para seguir entrenando.">
    <form class="flex flex-col gap-4" novalidate @submit.prevent="submit">
      <p
        v-if="$route.query.borrada"
        class="rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-800 dark:bg-brand-950 dark:text-brand-200"
        role="status"
      >
        Tu cuenta y tus datos fueron borrados.
      </p>
      <TextField v-model="email" label="Email" type="email" autocomplete="email" required />
      <TextField
        v-model="password"
        label="Contraseña"
        type="password"
        autocomplete="current-password"
        required
      />
      <p
        v-if="error"
        class="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
        role="alert"
      >
        {{ error }}
      </p>
      <BaseButton type="submit" block :loading="loading">Ingresar</BaseButton>
      <RouterLink
        to="/recuperar"
        class="self-center py-2 text-sm font-medium text-brand-700 dark:text-brand-300"
      >
        Olvidé mi contraseña
      </RouterLink>
    </form>
    <template #footer>
      ¿No tenés cuenta?
      <RouterLink to="/registro" class="font-semibold text-brand-700 dark:text-brand-300"
        >Creá una</RouterLink
      >
      <RouterLink
        v-if="suggestInstall"
        to="/instalar"
        class="mt-2 flex min-h-12 items-center justify-center font-medium text-brand-700 dark:text-brand-300"
        >Instalar la app en iPhone</RouterLink
      >
    </template>
  </AuthLayout>
</template>
