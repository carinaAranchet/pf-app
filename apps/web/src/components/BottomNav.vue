<script setup lang="ts">
import { ChartLine, Dumbbell, House, Sparkles, UserRound } from 'lucide-vue-next'

const items = [
  { to: '/', label: 'Inicio', icon: House },
  { to: '/entrenar', label: 'Entrenar', icon: Dumbbell },
  { to: '/asistente', label: 'IA', icon: Sparkles },
  { to: '/progreso', label: 'Progreso', icon: ChartLine },
  { to: '/perfil', label: 'Perfil', icon: UserRound },
]
</script>

<template>
  <nav
    aria-label="Navegación principal"
    class="fixed inset-x-0 bottom-0 z-20 border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-stone-800 dark:bg-stone-900/95"
  >
    <ul class="mx-auto grid max-w-lg grid-cols-5">
      <li v-for="item in items" :key="item.to">
        <RouterLink
          :to="item.to"
          class="flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-stone-500 transition-colors dark:text-stone-400"
          exact-active-class="!text-brand-600 dark:!text-brand-400"
        >
          <component :is="item.icon" class="size-6" aria-hidden="true" />
          <span>{{ item.label }}</span>
        </RouterLink>
      </li>
    </ul>
  </nav>
</template>
