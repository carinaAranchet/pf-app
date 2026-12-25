import { readCache, writeCache } from './offline-db'
import { supabase } from './supabase'

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

const BASE_URL = import.meta.env.VITE_API_URL
const OFFLINE_MESSAGE = 'No pudimos conectarnos. Revisá tu conexión.'
/** Con señal muy mala, cuánto esperar antes de usar la copia guardada. */
const SLOW_NETWORK_MS = 5000

/** Cliente HTTP de la API: agrega el token de Supabase y normaliza los errores. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  // Sin conexión, renovar el token puede tardar hasta 30 s: se corta antes.
  if (!navigator.onLine) throw new ApiError(0, OFFLINE_MESSAGE)
  const { data } = await supabase.auth.getSession()
  const headers = new Headers(init.headers)
  if (data.session) headers.set('Authorization', `Bearer ${data.session.access_token}`)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')

  let res: Response
  try {
    res = await fetch(`${BASE_URL}${path}`, { ...init, headers })
  } catch {
    throw new ApiError(0, OFFLINE_MESSAGE)
  }

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null
    throw new ApiError(res.status, body?.error ?? 'Algo salió mal. Probá de nuevo.')
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

/**
 * GET que guarda la respuesta en el dispositivo y la usa si no hay conexión o la red no responde.
 * La red siempre tiene prioridad; los errores de la API (404, 401…) no usan la copia.
 */
export async function cachedGet<T>(path: string): Promise<T> {
  const request = api<T>(path).then((data) => {
    void writeCache(path, data)
    return data
  })
  let timer: ReturnType<typeof setTimeout> | undefined
  const slow = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ApiError(0, OFFLINE_MESSAGE)), SLOW_NETWORK_MS)
  })
  try {
    return await Promise.race([request, slow])
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 0) throw e
    const cached = await readCache<T>(path)
    if (cached !== undefined) {
      request.catch(() => {}) // ya se respondió con la copia
      return cached
    }
    return request
  } finally {
    clearTimeout(timer)
  }
}
