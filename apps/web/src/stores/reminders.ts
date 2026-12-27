import type {
  AppNotification,
  Reminder,
  ReminderInput,
  ReminderSettings,
  RemindersResponse,
} from '@pf/shared'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api, cachedGet } from '@/lib/api'

export const useRemindersStore = defineStore('reminders', () => {
  const data = ref<RemindersResponse | null>(null)
  const notifications = ref<AppNotification[] | null>(null)
  const unread = computed(() => (notifications.value ?? []).filter((n) => !n.readAt).length)

  async function load() {
    const res = await cachedGet<RemindersResponse>('/v1/reminders')
    data.value = res
    // Las horas son las del celular: si cambió de zona horaria, se actualiza sola.
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
    if (timeZone && timeZone !== res.settings.timeZone) {
      await saveSettings({ ...res.settings, timeZone }).catch(() => {})
    }
  }

  async function saveSettings(settings: ReminderSettings) {
    await api<void>('/v1/reminders/settings', { method: 'PUT', body: JSON.stringify(settings) })
    if (data.value) data.value = { ...data.value, settings }
  }

  async function save(input: ReminderInput, id?: string) {
    await api(id ? `/v1/reminders/${id}` : '/v1/reminders', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(input),
    })
    await load().catch(() => {})
  }
  const toggle = ({ id, ...input }: Reminder) => save({ ...input, enabled: !input.enabled }, id)

  async function remove(id: string) {
    await api<void>(`/v1/reminders/${id}`, { method: 'DELETE' })
    await load().catch(() => {})
  }

  async function loadNotifications() {
    const res = await cachedGet<{ notifications: AppNotification[] }>('/v1/notifications')
    notifications.value = res.notifications
  }

  async function markRead() {
    await api<void>('/v1/notifications/read', { method: 'POST' })
    const readAt = new Date().toISOString()
    notifications.value = (notifications.value ?? []).map((n) => ({
      ...n,
      readAt: n.readAt ?? readAt,
    }))
  }

  function clear() {
    data.value = null
    notifications.value = null
  }

  return {
    data,
    notifications,
    unread,
    load,
    saveSettings,
    save,
    toggle,
    remove,
    loadNotifications,
    markRead,
    clear,
  }
})
