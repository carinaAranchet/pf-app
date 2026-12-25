<script setup lang="ts">
import { ShieldCheck } from 'lucide-vue-next'
import { ref } from 'vue'
import BaseButton from '@/components/BaseButton.vue'

/** Pide el consentimiento, requisito para guardar cualquier dato de salud. */
defineProps<{ busy: boolean }>()
defineEmits<{ accept: [] }>()
const accepted = ref(false)
</script>

<template>
  <div class="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900">
    <div class="mb-3 flex items-center gap-2 text-brand-700 dark:text-brand-300">
      <ShieldCheck class="size-6" aria-hidden="true" />
      <h3 class="font-semibold">Tus datos de salud son tuyos</h3>
    </div>
    <ul class="mb-4 list-disc space-y-1 pl-5 text-sm text-stone-700 dark:text-stone-300">
      <li>Los usamos solo para adaptar los ejercicios, avisarte y mostrarte tu evolución.</li>
      <li>No los compartimos con nadie.</li>
      <li>Podés borrarlos cuando quieras.</li>
    </ul>
    <label class="flex min-h-11 cursor-pointer items-start gap-3">
      <input v-model="accepted" type="checkbox" class="mt-1 size-5 shrink-0 accent-brand-600" />
      <span class="text-sm">
        Acepto que la app guarde mis datos de salud (lesiones, restricciones, dolor, peso y medidas)
        con este fin.
      </span>
    </label>
    <BaseButton class="mt-4" block :loading="busy" :disabled="!accepted" @click="$emit('accept')">
      Continuar
    </BaseButton>
  </div>
</template>
