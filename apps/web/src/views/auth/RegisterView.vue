<script setup lang="ts">
import { MailCheck } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import AuthLayout from '@/components/AuthLayout.vue'
import BaseButton from '@/components/BaseButton.vue'
import TextField from '@/components/TextField.vue'
import { authErrorMessage } from '@/lib/auth-errors'
import { supabase } from '@/lib/supabase'

const router = useRouter()
const email = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)
const sent = ref(false)

const passwordError = computed(() =>
  password.value && password.value.length < 8 ? 'Usá al menos 8 caracteres.' : '',
)

async function submit() {
  error.value = ''
  if (!email.value.includes('@')) {
    error.value = 'Ingresá un email válido.'
    return
  }
  if (password.value.length < 8) {
    error.value = 'La contraseña tiene que tener al menos 8 caracteres.'
    return
  }
  loading.value = true
  const { data, error: err } = await supabase.auth.signUp({
    email: email.value.trim(),
    password: password.value,
    options: { emailRedirectTo: window.location.origin },
  })
  loading.value = false
  if (err) {
    error.value = authErrorMessage(err)
    return
  }
  // Si la confirmación por email está desactivada, Supabase devuelve la sesión directamente.
  if (data.session) await router.replace('/')
  else sent.value = true
}
</script>

<template>
  <AuthLayout v-if="!sent" title="Creá tu cuenta" subtitle="Tu entrenador digital, adaptado a vos.">
    <form class="flex flex-col gap-4" novalidate @submit.prevent="submit">
      <TextField v-model="email" label="Email" type="email" autocomplete="email" required />
      <TextField
        v-model="password"
        label="Contraseña"
        type="password"
        autocomplete="new-password"
        hint="Mínimo 8 caracteres."
        :error="passwordError"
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
      <BaseButton type="submit" block :loading="loading">Crear cuenta</BaseButton>
      <p class="text-center text-sm text-stone-600 dark:text-stone-400">
        Para mayores de 18 años. Leé los
        <RouterLink to="/terminos" class="font-semibold text-brand-700 dark:text-brand-300"
          >términos de uso</RouterLink
        >
        y la
        <RouterLink to="/privacidad" class="font-semibold text-brand-700 dark:text-brand-300"
          >política de privacidad</RouterLink
        >.
      </p>
    </form>
    <template #footer>
      ¿Ya tenés cuenta?
      <RouterLink to="/ingresar" class="font-semibold text-brand-700 dark:text-brand-300"
        >Ingresá</RouterLink
      >
    </template>
  </AuthLayout>

  <AuthLayout
    v-else
    title="Revisá tu email"
    :subtitle="`Te mandamos un link a ${email} para confirmar tu cuenta.`"
  >
    <div class="flex justify-center text-brand-600">
      <MailCheck class="size-12" aria-hidden="true" />
    </div>
    <template #footer>
      <RouterLink to="/ingresar" class="font-semibold text-brand-700 dark:text-brand-300"
        >Volver a ingresar</RouterLink
      >
    </template>
  </AuthLayout>
</template>
