<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import BottomNav from '@/components/BottomNav.vue'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const auth = useAuthStore()
const showNav = computed(
  () =>
    auth.isAuthenticated && !route.meta.guestOnly && !route.meta.public && !route.meta.fullscreen,
)
</script>

<template>
  <div class="mx-auto min-h-dvh max-w-lg" :class="showNav ? 'pb-24' : ''">
    <RouterView />
  </div>
  <BottomNav v-if="showNav" />
</template>
