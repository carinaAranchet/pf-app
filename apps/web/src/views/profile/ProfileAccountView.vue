<script setup lang="ts">
import { ChevronRight, Download, Share } from 'lucide-vue-next'
import { onBeforeUnmount, ref } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import FormError from '@/components/FormError.vue'
import DeleteAccountSheet from '@/components/profile/DeleteAccountSheet.vue'
import SubPageHeader from '@/components/SubPageHeader.vue'
import { useAction } from '@/composables/useAction'
import { api } from '@/lib/api'
import { localDay } from '@/lib/format'
import { isAppleMobile } from '@/lib/install'
import { CONTACT_EMAIL } from '@/lib/legal'

const { busy, error, run } = useAction()
const deleting = ref(false)
const file = ref<File | null>(null)
const url = ref('')

const prepare = () =>
  run(async () => {
    const data = await api<unknown>('/v1/account/export')
    const name = `pf-mis-datos-${localDay()}.json`
    file.value = new File([JSON.stringify(data, null, 2)], name, { type: 'application/json' })
    url.value = URL.createObjectURL(file.value)
  })
onBeforeUnmount(() => URL.revokeObjectURL(url.value))

// En iPhone, con la app instalada, un archivo se guarda desde el menú Compartir.
const canShare = () =>
  isAppleMobile() && !!file.value && !!navigator.canShare?.({ files: [file.value] })
const share = () => navigator.share({ files: [file.value!] }).catch(() => {}) // canceló

const links = [
  { to: '/terminos', label: 'Términos de uso' },
  { to: '/privacidad', label: 'Política de privacidad' },
]
const actionClass =
  'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 font-semibold text-white hover:bg-brand-700'
</script>

<template>
  <SubPageHeader title="Cuenta y privacidad" back="/perfil" />
  <div class="flex flex-col gap-4 px-5 pb-8">
    <section class="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900">
      <h2 class="font-semibold">Descargar mis datos</h2>
      <p class="mt-1 mb-4 text-sm text-stone-600 dark:text-stone-400">
        Un archivo JSON con todo lo que registraste. Incluye tus datos de salud: guardalo en un
        lugar seguro.
      </p>
      <BaseButton v-if="!file" variant="secondary" block :loading="busy" @click="prepare">
        Preparar archivo
      </BaseButton>
      <button v-else-if="canShare()" type="button" :class="actionClass" @click="share">
        <Share class="size-5" aria-hidden="true" /> Guardar archivo
      </button>
      <a v-else :href="url" :download="file.name" :class="actionClass">
        <Download class="size-5" aria-hidden="true" /> Guardar archivo
      </a>
      <FormError class="mt-3" :message="error" />
    </section>

    <nav aria-label="Información legal">
      <ul
        class="divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white shadow-sm dark:divide-stone-800 dark:bg-stone-900"
      >
        <li v-for="l in links" :key="l.to">
          <RouterLink
            :to="l.to"
            class="flex min-h-14 items-center px-5 font-medium hover:bg-stone-50 dark:hover:bg-stone-800"
          >
            <span class="flex-1">{{ l.label }}</span>
            <ChevronRight class="size-5 text-stone-400" aria-hidden="true" />
          </RouterLink>
        </li>
        <li v-if="CONTACT_EMAIL">
          <a
            :href="`mailto:${CONTACT_EMAIL}?subject=PF`"
            class="flex min-h-14 items-center px-5 font-medium hover:bg-stone-50 dark:hover:bg-stone-800"
          >
            <span class="flex-1">Contar un problema o una idea</span>
            <ChevronRight class="size-5 text-stone-400" aria-hidden="true" />
          </a>
        </li>
      </ul>
    </nav>

    <section class="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900">
      <h2 class="font-semibold">Borrar la cuenta</h2>
      <p class="mt-1 mb-4 text-sm text-stone-600 dark:text-stone-400">
        Elimina tu cuenta y todos tus datos, para siempre.
      </p>
      <BaseButton variant="danger" block @click="deleting = true">Borrar mi cuenta</BaseButton>
    </section>
  </div>
  <DeleteAccountSheet v-if="deleting" @close="deleting = false" />
</template>
