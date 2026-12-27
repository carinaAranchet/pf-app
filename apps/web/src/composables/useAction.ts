import { ref } from 'vue'
import { ApiError } from '@/lib/api'

/** Ejecuta una acción por vez y deja el error listo para mostrar. Devuelve si salió bien. */
export function useAction() {
  const busy = ref(false)
  const error = ref('')

  async function run(action: () => Promise<unknown>): Promise<boolean> {
    if (busy.value) return false
    busy.value = true
    error.value = ''
    try {
      await action()
      return true
    } catch (e) {
      error.value = e instanceof ApiError ? e.message : 'Algo salió mal. Probá de nuevo.'
      return false
    } finally {
      busy.value = false
    }
  }
  return { busy, error, run }
}
