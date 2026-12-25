import { onBeforeUnmount, onMounted, ref } from 'vue'
import { localDay } from '@/lib/format'

/** Día local actual. Se actualiza al volver a la app, que puede quedar abierta de un día al otro. */
export function useToday() {
  const today = ref(localDay())
  const refresh = () => {
    today.value = localDay()
  }
  onMounted(() => document.addEventListener('visibilitychange', refresh))
  onBeforeUnmount(() => document.removeEventListener('visibilitychange', refresh))
  return today
}
