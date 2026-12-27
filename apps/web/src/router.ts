import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useProfileStore } from '@/stores/profile'

declare module 'vue-router' {
  interface RouteMeta {
    /** Pantallas de autenticación: accesibles sin sesión y sin barra inferior. */
    guestOnly?: boolean
    /** Accesible con o sin sesión. */
    public?: boolean
    /** Pantalla completa, sin barra inferior (por ejemplo, el onboarding). */
    fullscreen?: boolean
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
    path: '/bienvenida',
    name: 'onboarding',
    component: () => import('@/views/OnboardingView.vue'),
    meta: { title: 'Bienvenida', fullscreen: true },
  },
  {
    path: '/entrenar',
    name: 'train',
    component: () => import('@/views/TrainView.vue'),
    meta: { title: 'Entrenar' },
  },
  {
    path: '/rutinas/nueva',
    name: 'routine-new',
    component: () => import('@/views/routines/NewRoutineView.vue'),
    meta: { title: 'Nueva rutina' },
  },
  {
    path: '/rutinas/nueva/editar',
    name: 'routine-create',
    component: () => import('@/views/routines/RoutineEditView.vue'),
    meta: { title: 'Nueva rutina', fullscreen: true },
  },
  {
    path: '/rutinas/:id',
    name: 'routine',
    component: () => import('@/views/routines/RoutineDetailView.vue'),
    meta: { title: 'Rutina' },
  },
  {
    path: '/rutinas/:id/editar',
    name: 'routine-edit',
    component: () => import('@/views/routines/RoutineEditView.vue'),
    meta: { title: 'Editar rutina', fullscreen: true },
  },
  {
    path: '/rutinas/:id/historial',
    name: 'routine-history',
    component: () => import('@/views/routines/RoutineHistoryView.vue'),
    meta: { title: 'Historial de la rutina' },
  },
  {
    path: '/entrenamiento',
    name: 'workout',
    component: () => import('@/views/training/WorkoutView.vue'),
    meta: { title: 'Entrenamiento', fullscreen: true },
  },
  {
    path: '/entrenamiento/:id/resumen',
    name: 'workout-summary',
    component: () => import('@/views/training/WorkoutSummaryView.vue'),
    meta: { title: 'Resumen', fullscreen: true },
  },
  {
    path: '/ejercicios',
    name: 'exercises',
    component: () => import('@/views/ExercisesView.vue'),
    meta: { title: 'Ejercicios' },
  },
  {
    path: '/ejercicios/:slug',
    name: 'exercise',
    component: () => import('@/views/ExerciseDetailView.vue'),
    meta: { title: 'Ejercicio' },
  },
  {
    path: '/asistente/historial',
    name: 'assistant-history',
    component: () => import('@/views/assistant/AssistantHistoryView.vue'),
    meta: { title: 'Conversaciones' },
  },
  {
    path: '/asistente/:id?',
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
    path: '/progreso/medidas',
    name: 'measurements',
    component: () => import('@/views/progress/MeasurementsView.vue'),
    meta: { title: 'Peso y medidas' },
  },
  {
    path: '/objetivos',
    name: 'goals',
    component: () => import('@/views/goals/GoalsView.vue'),
    meta: { title: 'Objetivos' },
  },
  {
    path: '/objetivos/nuevo',
    name: 'goal-new',
    component: () => import('@/views/goals/GoalEditView.vue'),
    meta: { title: 'Nuevo objetivo' },
  },
  {
    path: '/objetivos/:id',
    name: 'goal',
    component: () => import('@/views/goals/GoalDetailView.vue'),
    meta: { title: 'Objetivo' },
  },
  {
    path: '/objetivos/:id/editar',
    name: 'goal-edit',
    component: () => import('@/views/goals/GoalEditView.vue'),
    meta: { title: 'Editar objetivo' },
  },
  {
    path: '/comidas',
    name: 'nutrition',
    component: () => import('@/views/NutritionView.vue'),
    meta: { title: 'Comidas y agua' },
  },
  {
    path: '/recordatorios',
    name: 'reminders',
    component: () => import('@/views/reminders/RemindersView.vue'),
    meta: { title: 'Recordatorios' },
  },
  {
    path: '/notificaciones',
    name: 'notifications',
    component: () => import('@/views/reminders/NotificationsView.vue'),
    meta: { title: 'Notificaciones' },
  },
  {
    path: '/perfil',
    name: 'profile',
    component: () => import('@/views/ProfileView.vue'),
    meta: { title: 'Perfil' },
  },
  {
    path: '/perfil/datos',
    name: 'profile-data',
    component: () => import('@/views/profile/ProfileDataView.vue'),
    meta: { title: 'Datos personales' },
  },
  {
    path: '/perfil/entrenamiento',
    name: 'profile-training',
    component: () => import('@/views/profile/ProfileTrainingView.vue'),
    meta: { title: 'Objetivo y disponibilidad' },
  },
  {
    path: '/perfil/equipamiento',
    name: 'profile-equipment',
    component: () => import('@/views/profile/ProfileEquipmentView.vue'),
    meta: { title: 'Equipamiento' },
  },
  {
    path: '/perfil/salud',
    name: 'profile-health',
    component: () => import('@/views/profile/ProfileHealthView.vue'),
    meta: { title: 'Lesiones y restricciones' },
  },
  {
    path: '/perfil/cuenta',
    name: 'account',
    component: () => import('@/views/profile/ProfileAccountView.vue'),
    meta: { title: 'Cuenta y privacidad' },
  },
  {
    path: '/aceptar',
    name: 'accept-terms',
    component: () => import('@/views/legal/AcceptTermsView.vue'),
    meta: { title: 'Términos de uso', fullscreen: true },
  },
  {
    path: '/terminos',
    name: 'terms',
    component: () => import('@/views/legal/LegalView.vue'),
    meta: { title: 'Términos de uso', public: true },
  },
  {
    path: '/privacidad',
    name: 'privacy',
    component: () => import('@/views/legal/LegalView.vue'),
    meta: { title: 'Política de privacidad', public: true },
  },
  {
    path: '/instalar',
    name: 'install',
    component: () => import('@/views/InstallView.vue'),
    meta: { public: true, title: 'Instalar en iPhone' },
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
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  await auth.init()

  if (auth.recovering && to.name !== 'reset') return { name: 'reset' }
  if (to.meta.public) return true
  if (to.meta.guestOnly) return auth.isAuthenticated ? { name: 'home' } : true
  if (!auth.isAuthenticated)
    return { name: 'login', query: to.fullPath !== '/' ? { r: to.fullPath } : {} }

  // La primera vez, aceptar los términos y hacer el onboarding. Si la API no responde, no bloquear
  // la navegación.
  const profile = useProfileStore()
  try {
    await profile.load()
  } catch {
    return true // sin conexión: seguir
  }
  // Un entrenamiento en curso no se interrumpe, y sin conexión no se podrían aceptar.
  const training = to.name === 'workout' || to.name === 'workout-summary'
  if (profile.needsTerms && navigator.onLine && !training) {
    if (to.name === 'accept-terms') return true
    return { name: 'accept-terms', query: to.fullPath !== '/' ? { r: to.fullPath } : {} }
  }
  if (to.name === 'accept-terms') return { name: 'home' }
  if (to.name !== 'onboarding' && profile.needsOnboarding) return { name: 'onboarding' }
  return true
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · PF` : 'PF — Entrenamiento'
})
