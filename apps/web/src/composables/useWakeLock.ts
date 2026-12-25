import { onBeforeUnmount, onMounted } from 'vue'

/** Mantiene la pantalla encendida. El navegador lo suelta al ocultar la app: se vuelve a pedir. */
export function useWakeLock() {
  let lock: WakeLockSentinel | null = null
  let mounted = false

  async function request() {
    if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return
    try {
      const acquired = await navigator.wakeLock.request('screen')
      if (mounted) lock = acquired
      else await acquired.release()
    } catch {
      // Batería baja o permiso denegado: no es imprescindible.
    }
  }

  onMounted(() => {
    mounted = true
    void request()
    document.addEventListener('visibilitychange', request)
  })
  onBeforeUnmount(() => {
    mounted = false
    document.removeEventListener('visibilitychange', request)
    void lock?.release().catch(() => {})
  })
}
