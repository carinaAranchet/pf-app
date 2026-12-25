<script setup lang="ts">
import { BODY_ZONE_LABELS, BODY_ZONES, isHighPain, type BodyZone } from '@pf/shared'
import AlertBox from '@/components/AlertBox.vue'
import BaseButton from '@/components/BaseButton.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import ChipButton from '@/components/ChipButton.vue'
import ScalePicker from './ScalePicker.vue'

/** Registro de dolor (RF-033). Con dolor alto sugiere parar y ofrece salidas (RN-011). */
defineProps<{ pain: number | null; zone: BodyZone | null; stored: boolean }>()
defineEmits<{
  'update:pain': [value: number | null]
  'update:zone': [value: BodyZone | null]
  substitute: []
  skip: []
  close: []
}>()
</script>

<template>
  <BottomSheet title="¿Sentís dolor?" @close="$emit('close')">
    <div class="flex flex-col gap-5 pt-1">
      <ScalePicker
        label="Dolor"
        :min="0"
        low="nada"
        high="insoportable"
        :model-value="pain"
        @update:model-value="$emit('update:pain', $event)"
      />

      <AlertBox v-if="isHighPain(pain)" tone="danger" title="Te conviene parar con este ejercicio">
        <p role="alert">
          Con un dolor así no sigas forzando. Si no se va o vuelve a aparecer, consultá con un
          profesional de la salud.
        </p>
        <div class="mt-3 grid grid-cols-2 gap-2">
          <BaseButton variant="danger" @click="$emit('skip')">Dejarlo acá</BaseButton>
          <BaseButton variant="secondary" @click="$emit('substitute')">Sustituir</BaseButton>
        </div>
      </AlertBox>

      <div v-if="pain">
        <p class="mb-2 text-sm font-medium">¿Dónde?</p>
        <div class="flex flex-wrap gap-2" role="radiogroup" aria-label="Zona del dolor">
          <ChipButton
            v-for="z in BODY_ZONES"
            :key="z"
            :selected="zone === z"
            @click="$emit('update:zone', zone === z ? null : z)"
          >
            {{ BODY_ZONE_LABELS[z] }}
          </ChipButton>
        </div>
      </div>

      <p v-if="!stored" class="text-sm text-stone-600 dark:text-stone-400">
        No vamos a guardar este dato en tu cuenta porque no diste consentimiento para datos de
        salud. Podés cambiarlo en Perfil.
      </p>
    </div>
    <template #footer>
      <BaseButton block variant="secondary" @click="$emit('close')">Listo</BaseButton>
    </template>
  </BottomSheet>
</template>
