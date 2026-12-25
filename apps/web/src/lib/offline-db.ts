import Dexie, { type Table } from 'dexie'
import type { LocalSession } from './workout'

/**
 * Datos en el dispositivo (IndexedDB):
 * - `sessions`: entrenamientos en curso y terminados. Es la fuente de verdad hasta sincronizar.
 * - `cache`: última respuesta de la API, para leer sin conexión. Se puede borrar en cualquier momento.
 */
class OfflineDb extends Dexie {
  sessions!: Table<LocalSession, string>
  cache!: Table<{ key: string; data: unknown }, string>

  constructor() {
    // Escritura estricta: una serie registrada sobrevive aunque se apague el celular.
    super('pf-app', { chromeTransactionDurability: 'strict' })
    this.version(1).stores({ sessions: 'id, [userId+status]', cache: 'key' })
  }
}
export const db = new OfflineDb()

let userId: string | null = null
export function setLocalUser(id: string | null) {
  userId = id
}
export const localUser = () => userId

const cacheKey = (path: string) => `${userId}:${path}`

// La caché es una ayuda: si IndexedDB no está disponible, la app sigue funcionando con conexión.
export async function readCache<T>(path: string): Promise<T | undefined> {
  if (!userId) return undefined
  try {
    return (await db.cache.get(cacheKey(path)))?.data as T | undefined
  } catch {
    return undefined
  }
}

export async function writeCache(path: string, data: unknown): Promise<void> {
  if (!userId || data === undefined) return
  try {
    await db.cache.put({ key: cacheKey(path), data })
  } catch {
    // sin espacio o sin IndexedDB
  }
}

export async function clearCache(): Promise<void> {
  try {
    await db.cache.clear()
  } catch {
    // sin IndexedDB
  }
}
