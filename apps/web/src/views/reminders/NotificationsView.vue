<script setup lang="ts">
import { Bell, ChevronRight } from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import EmptyState from '@/components/EmptyState.vue'
import ErrorRetry from '@/components/ErrorRetry.vue'
import PushCard from '@/components/reminders/PushCard.vue'
import SubPageHeader from '@/components/SubPageHeader.vue'
import { useAction } from '@/composables/useAction'
import { useRemindersStore } from '@/stores/reminders'

const store = useRemindersStore()
const { error, run } = useAction()
/** Las que eran nuevas al entrar: siguen destacadas aunque ya cuenten como leídas (RF-090). */
const fresh = ref(new Set<string>())

async function load() {
  if (!(await run(store.loadNotifications))) return
  fresh.value = new Set(store.notifications!.filter((n) => !n.readAt).map((n) => n.id))
  if (fresh.value.size) void store.markRead().catch(() => {})
}
onMounted(() => {
  void load()
  if (!store.data) void store.load().catch(() => {})
})

const items = computed(() =>
  (store.notifications ?? []).map((n) => ({
    ...n,
    isNew: fresh.value.has(n.id),
    when: new Date(n.createdAt).toLocaleString('es-AR', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }),
  })),
)
</script>

<template>
  <SubPageHeader title="Notificaciones" />
  <div class="flex flex-col gap-4 px-5 pb-8">
    <PushCard v-if="store.data?.pushKey" :push-key="store.data.pushKey" only-pending />
    <ErrorRetry v-if="error && !store.notifications" :message="error" @retry="load" />
    <div
      v-else-if="!store.notifications"
      class="h-52 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800"
    />
    <EmptyState
      v-else-if="!items.length"
      class="mx-0!"
      :icon="Bell"
      title="No tenés notificaciones"
      description="Acá van a aparecer tus recordatorios."
    />
    <ul
      v-else
      class="divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white shadow-sm dark:divide-stone-800 dark:bg-stone-900"
    >
      <li v-for="n in items" :key="n.id">
        <RouterLink
          :to="n.url"
          class="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-stone-50 dark:hover:bg-stone-800"
        >
          <span class="min-w-0 flex-1">
            <span class="flex items-center gap-2 font-semibold">
              <span class="wrap-anywhere">{{ n.title }}</span>
              <span
                v-if="n.isNew"
                class="shrink-0 rounded-full bg-brand-600 px-2 py-0.5 text-xs font-medium text-white"
              >
                Nueva
              </span>
            </span>
            <span class="block text-sm text-stone-700 dark:text-stone-300">{{ n.body }}</span>
            <span class="block text-xs text-stone-600 dark:text-stone-400">{{ n.when }}</span>
          </span>
          <ChevronRight class="size-5 shrink-0 text-stone-400" aria-hidden="true" />
        </RouterLink>
      </li>
    </ul>
    <RouterLink
      to="/recordatorios"
      class="flex min-h-12 items-center justify-center font-medium text-brand-700 dark:text-brand-300"
    >
      Configurar recordatorios
    </RouterLink>
  </div>
</template>
