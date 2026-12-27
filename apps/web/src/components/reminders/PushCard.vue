<script setup lang="ts">
import { onMounted, ref } from 'vue'
import AlertBox from '@/components/AlertBox.vue'
import BaseButton from '@/components/BaseButton.vue'
import FormError from '@/components/FormError.vue'
import ToggleSwitch from '@/components/ToggleSwitch.vue'
import { useAction } from '@/composables/useAction'
import { disablePush, enablePush, pushState, type PushState } from '@/lib/push'

/** Avisos en este dispositivo. Sin ellos, los recordatorios igual aparecen dentro de la app. */
const props = defineProps<{ pushKey: string }>()
const state = ref<PushState | null>(null)
const { busy, error, run } = useAction()

onMounted(async () => {
  state.value = await pushState()
  // Vuelve a registrarlo por si el servidor lo olvidó o cambió su clave.
  if (state.value === 'on') void enablePush(props.pushKey).catch(() => {})
})
const enable = () =>
  run(async () => {
    state.value = await enablePush(props.pushKey)
  })
const disable = () =>
  run(async () => {
    try {
      await disablePush()
    } finally {
      state.value = await pushState()
    }
  })
</script>

<template>
  <div v-if="state">
    <div
      v-if="state === 'on' || state === 'off'"
      class="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900"
    >
      <div class="flex items-center gap-3">
        <div class="flex-1">
          <h2 class="font-semibold">Avisos en este celular</h2>
          <p class="text-sm text-stone-600 dark:text-stone-400">
            {{
              state === 'on'
                ? 'Activados. Te llegan aunque la app esté cerrada.'
                : 'Sin activarlos, los ves solo dentro de la app.'
            }}
          </p>
        </div>
        <ToggleSwitch
          v-if="state === 'on'"
          checked
          label="Avisos en este celular"
          :disabled="busy"
          @toggle="disable"
        />
      </div>
      <BaseButton v-if="state === 'off'" class="mt-3" block :loading="busy" @click="enable">
        Activar avisos
      </BaseButton>
    </div>
    <AlertBox v-else-if="state === 'install'" title="Para recibir avisos, instalá la app">
      En iPhone los avisos funcionan solo con la app en la pantalla de inicio.
      <RouterLink to="/instalar" class="flex min-h-12 items-center font-semibold underline">
        Ver cómo instalarla
      </RouterLink>
    </AlertBox>
    <AlertBox v-else-if="state === 'denied'" tone="warning" title="Los avisos están bloqueados">
      Habilitalos en los permisos de este sitio, en la configuración del navegador.
    </AlertBox>
    <AlertBox v-else>
      Este navegador no permite avisos. Vas a ver los recordatorios dentro de la app.
    </AlertBox>
    <FormError class="mt-2" :message="error" />
  </div>
</template>
