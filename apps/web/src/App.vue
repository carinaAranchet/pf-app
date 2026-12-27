<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BottomNav from '@/components/BottomNav.vue'
import { refreshPush } from '@/lib/push'
import { useAuthStore } from '@/stores/auth'
import { useTrainingStore } from '@/stores/training'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const showNav = computed(
  () =>
    auth.isAuthenticated && !route.meta.guestOnly && !route.meta.public && !route.meta.fullscreen,
)

// Envía los entrenamientos pendientes al ingresar, al recuperar la conexión y al volver a la app.
const training = useTrainingStore()
const sync = () => {
  if (auth.isAuthenticated && document.visibilityState === 'visible') void training.sync()
}
watch(() => auth.isAuthenticated, sync, { immediate: true })
watch(
  () => auth.isAuthenticated,
  (signedIn) => signedIn && void refreshPush().catch(() => {}),
  { immediate: true },
)
// Al tocar una notificación con la app abierta (ver public/push-sw.js).
const onWorkerMessage = ({ data }: MessageEvent) => {
  if (data?.type === 'navigate') void router.push(data.url)
}
onMounted(() => {
  navigator.serviceWorker?.addEventListener('message', onWorkerMessage)
  window.addEventListener('online', sync)
  document.addEventListener('visibilitychange', sync)
})
onBeforeUnmount(() => {
  navigator.serviceWorker?.removeEventListener('message', onWorkerMessage)
  window.removeEventListener('online', sync)
  document.removeEventListener('visibilitychange', sync)
})
</script>

<template>
  <main class="mx-auto min-h-dvh max-w-lg" :class="showNav ? 'pb-24' : ''">
    <RouterView />
  </main>
  <BottomNav v-if="showNav" />
</template>
