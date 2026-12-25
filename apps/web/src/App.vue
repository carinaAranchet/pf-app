<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import BottomNav from '@/components/BottomNav.vue'
import { useAuthStore } from '@/stores/auth'
import { useTrainingStore } from '@/stores/training'

const route = useRoute()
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
onMounted(() => {
  window.addEventListener('online', sync)
  document.addEventListener('visibilitychange', sync)
})
onBeforeUnmount(() => {
  window.removeEventListener('online', sync)
  document.removeEventListener('visibilitychange', sync)
})
</script>

<template>
  <div class="mx-auto min-h-dvh max-w-lg" :class="showNav ? 'pb-24' : ''">
    <RouterView />
  </div>
  <BottomNav v-if="showNav" />
</template>
