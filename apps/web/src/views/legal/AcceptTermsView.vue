<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AlertBox from '@/components/AlertBox.vue'
import AuthLayout from '@/components/AuthLayout.vue'
import BaseButton from '@/components/BaseButton.vue'
import FormError from '@/components/FormError.vue'
import { useAction } from '@/composables/useAction'
import { useAuthStore } from '@/stores/auth'
import { useProfileStore } from '@/stores/profile'

/** Se muestra al entrar por primera vez y cuando cambian los términos. */
const profile = useProfileStore()
const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const accepted = ref(false)
const { busy, error, run } = useAction()

async function accept() {
  if (await run(profile.acceptTerms)) {
    const next = route.query.r
    await router.replace(typeof next === 'string' && next.startsWith('/') ? next : '/')
  }
}
async function leave() {
  await run(auth.signOut)
  await router.replace('/ingresar')
}
const linkClass = 'font-semibold text-brand-700 underline dark:text-brand-300'
</script>

<template>
  <AuthLayout title="Antes de seguir" subtitle="Leelo una vez: es corto.">
    <div class="flex flex-col gap-5">
      <AlertBox tone="warning" title="PF no reemplaza a un profesional">
        Si tenés una lesión, una enfermedad, dolor o estás embarazada, consultá antes de entrenar.
        Si algo te duele, frená.
      </AlertBox>
      <div class="flex min-h-12 items-start gap-3">
        <input
          id="accept-terms"
          v-model="accepted"
          type="checkbox"
          class="mt-0.5 size-6 shrink-0 accent-brand-600"
        />
        <label for="accept-terms">
          Tengo 18 años o más y acepto los
          <RouterLink to="/terminos" :class="linkClass">términos de uso</RouterLink> y la
          <RouterLink to="/privacidad" :class="linkClass">política de privacidad</RouterLink>.
        </label>
      </div>
      <FormError :message="error" />
      <BaseButton block :loading="busy" :disabled="!accepted" @click="accept">Aceptar</BaseButton>
      <BaseButton variant="ghost" :disabled="busy" @click="leave">Salir</BaseButton>
    </div>
  </AuthLayout>
</template>
