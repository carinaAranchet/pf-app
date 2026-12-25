<script setup lang="ts">
import { CircleCheck, Share, SquarePlus } from 'lucide-vue-next'
import SubPageHeader from '@/components/SubPageHeader.vue'
import { isInstalled } from '@/lib/install'

const installed = isInstalled()
const host = window.location.host

// Nombres de botones según la guía de Apple:
// https://support.apple.com/es-lamr/guide/iphone/iphea86e5236/ios
const steps = [
  { title: 'Abrí esta página en Safari', detail: `La dirección es ${host}` },
  {
    title: 'Tocá Compartir',
    icon: Share,
    detail: 'Si no lo ves, tocá antes el botón de menú de la barra de Safari.',
  },
  {
    title: 'Elegí Agregar a Inicio',
    icon: SquarePlus,
    detail: 'Está más abajo en la lista. Si no aparece, sumalo desde Editar acciones, al final.',
  },
  { title: 'Activá Abrir como app web', detail: 'Así se abre a pantalla completa.' },
  { title: 'Tocá Agregar', detail: 'El ícono de PF queda en tu pantalla de inicio.' },
]
</script>

<template>
  <SubPageHeader
    title="Instalar en iPhone"
    subtitle="Se hace una sola vez, desde Safari."
    back="/"
  />
  <div class="flex flex-col gap-4 px-5 pb-8">
    <p
      v-if="installed"
      class="flex items-center gap-3 rounded-2xl bg-brand-50 p-4 text-brand-800 dark:bg-brand-950 dark:text-brand-200"
      role="status"
    >
      <CircleCheck class="size-5 shrink-0" aria-hidden="true" />
      Ya estás usando la app instalada.
    </p>
    <template v-else>
      <ol
        class="divide-y divide-stone-100 rounded-2xl bg-white shadow-sm dark:divide-stone-800 dark:bg-stone-900"
      >
        <li v-for="(s, i) in steps" :key="s.title" class="flex items-start gap-4 p-4">
          <span
            class="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-600 font-semibold text-white"
            aria-hidden="true"
            >{{ i + 1 }}</span
          >
          <div class="min-w-0 flex-1">
            <p class="pt-1 font-semibold">{{ s.title }}</p>
            <p class="text-sm break-words text-stone-600 dark:text-stone-400">{{ s.detail }}</p>
          </div>
          <component
            :is="s.icon"
            v-if="s.icon"
            class="mt-1 size-6 shrink-0 text-brand-600 dark:text-brand-400"
            aria-hidden="true"
          />
        </li>
      </ol>
      <div
        class="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100"
      >
        <p class="font-semibold">Antes de cambiar a la app instalada</p>
        <p class="mt-1">
          Si tenés un entrenamiento en curso o sin enviar, terminalo acá y esperá a que se envíe.
          Puede que tengas que ingresar de nuevo con tu cuenta.
        </p>
      </div>
    </template>
  </div>
</template>
