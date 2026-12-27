<script setup lang="ts">
import { ChartLine, Dumbbell, House, Sparkles, UserRound } from 'lucide-vue-next'
import { useRoute } from 'vue-router'

const route = useRoute()

const items = [
  { to: '/', label: 'Inicio', icon: House, match: ['/comidas', '/notificaciones'] },
  {
    to: '/entrenar',
    label: 'Entrenar',
    icon: Dumbbell,
    match: ['/entrenar', '/rutinas', '/entrenamiento', '/ejercicios'],
  },
  { to: '/asistente', label: 'IA', icon: Sparkles, match: ['/asistente'] },
  { to: '/progreso', label: 'Progreso', icon: ChartLine, match: ['/progreso', '/objetivos'] },
  { to: '/perfil', label: 'Perfil', icon: UserRound, match: ['/perfil', '/recordatorios'] },
]

/** Una sección queda activa también en sus subpantallas (por ejemplo, /ejercicios/... → Entrenar). */
function isActive(item: (typeof items)[number]) {
  if (route.path === item.to) return true
  return item.match.some((p) => route.path === p || route.path.startsWith(`${p}/`))
}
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
          :aria-current="isActive(item) ? 'page' : undefined"
          class="flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors"
          :class="
            isActive(item)
              ? 'text-brand-600 dark:text-brand-400'
              : 'text-stone-500 dark:text-stone-400'
          "
          active-class=""
          exact-active-class=""
        >
          <component :is="item.icon" class="size-6" aria-hidden="true" />
          <span>{{ item.label }}</span>
        </RouterLink>
      </li>
    </ul>
  </nav>
</template>
