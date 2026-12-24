import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

declare module 'vue-router' {
  interface RouteMeta {
    /** Pantallas de autenticación: accesibles sin sesión y sin barra inferior. */
    guestOnly?: boolean
    /** Accesible con o sin sesión. */
    public?: boolean
    title?: string
  }
}

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: () => import('@/views/HomeView.vue'),
    meta: { title: 'Inicio' },
  },
  {
    path: '/entrenar',
    name: 'train',
    component: () => import('@/views/TrainView.vue'),
    meta: { title: 'Entrenar' },
  },
  {
    path: '/asistente',
    name: 'assistant',
    component: () => import('@/views/AssistantView.vue'),
    meta: { title: 'Asistente' },
  },
  {
    path: '/progreso',
    name: 'progress',
    component: () => import('@/views/ProgressView.vue'),
    meta: { title: 'Progreso' },
  },
  {
    path: '/perfil',
    name: 'profile',
    component: () => import('@/views/ProfileView.vue'),
    meta: { title: 'Perfil' },
  },
  {
    path: '/ingresar',
    name: 'login',
    component: () => import('@/views/auth/LoginView.vue'),
    meta: { guestOnly: true, title: 'Ingresar' },
  },
  {
    path: '/registro',
    name: 'register',
    component: () => import('@/views/auth/RegisterView.vue'),
    meta: { guestOnly: true, title: 'Crear cuenta' },
  },
  {
    path: '/recuperar',
    name: 'forgot',
    component: () => import('@/views/auth/ForgotPasswordView.vue'),
    meta: { guestOnly: true, title: 'Recuperar contraseña' },
  },
  {
    path: '/restablecer',
    name: 'reset',
    component: () => import('@/views/auth/ResetPasswordView.vue'),
    meta: { public: true, title: 'Nueva contraseña' },
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  await auth.init()

  if (auth.recovering && to.name !== 'reset') return { name: 'reset' }
  if (to.meta.public) return true
  if (to.meta.guestOnly) return auth.isAuthenticated ? { name: 'home' } : true
  if (!auth.isAuthenticated)
    return { name: 'login', query: to.fullPath !== '/' ? { r: to.fullPath } : {} }
  return true
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · PF` : 'PF — Entrenamiento'
})
