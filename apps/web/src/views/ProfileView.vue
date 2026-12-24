<script setup lang="ts">
import { LogOut, Monitor, Moon, Sun } from 'lucide-vue-next'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import BaseButton from '@/components/BaseButton.vue'
import PageHeader from '@/components/PageHeader.vue'
import { useTheme, type Theme } from '@/composables/useTheme'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const { theme } = useTheme()
const signingOut = ref(false)

const themes: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: 'system', label: 'Sistema', icon: Monitor },
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Oscuro', icon: Moon },
]

async function signOut() {
  signingOut.value = true
  await auth.signOut()
  await router.replace('/ingresar')
}
</script>

<template>
  <PageHeader title="Perfil" :subtitle="auth.user?.email ?? ''" />

  <section class="mx-5 mb-6 rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900">
    <h2 id="theme-label" class="mb-3 font-semibold">Apariencia</h2>
    <div role="radiogroup" aria-labelledby="theme-label" class="grid grid-cols-3 gap-2">
      <button
        v-for="t in themes"
        :key="t.value"
        type="button"
        role="radio"
        :aria-checked="theme === t.value"
        class="flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border text-sm font-medium transition-colors"
        :class="
          theme === t.value
            ? 'border-brand-600 bg-brand-50 text-brand-800 dark:border-brand-400 dark:bg-brand-950 dark:text-brand-200'
            : 'border-stone-200 text-stone-600 dark:border-stone-700 dark:text-stone-300'
        "
        @click="theme = t.value"
      >
        <component :is="t.icon" class="size-5" aria-hidden="true" />
        {{ t.label }}
      </button>
    </div>
  </section>

  <div class="mx-5">
    <BaseButton variant="secondary" block :loading="signingOut" @click="signOut">
      <LogOut class="size-5" aria-hidden="true" /> Cerrar sesión
    </BaseButton>
  </div>
</template>
