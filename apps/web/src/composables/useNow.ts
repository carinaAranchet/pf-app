import { onBeforeUnmount, onMounted, ref } from 'vue'

/** Hora actual, actualizada varias veces por segundo y al volver a la app. */
export function useNow(intervalMs = 250) {
  const now = ref(Date.now())
  const tick = () => {
    now.value = Date.now()
  }
  let timer: ReturnType<typeof setInterval> | undefined
  onMounted(() => {
    timer = setInterval(tick, intervalMs)
    document.addEventListener('visibilitychange', tick)
  })
  onBeforeUnmount(() => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', tick)
  })
  return now
}
