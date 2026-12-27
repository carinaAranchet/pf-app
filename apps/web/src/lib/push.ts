import type { PushSubscriptionInput, PushTestResult } from '@pf/shared'
import { api, ApiError } from './api'
import { isAppleMobile, isInstalled } from './install'

/** `install`: en iPhone los avisos solo funcionan con la app instalada. */
export type PushState = 'on' | 'off' | 'denied' | 'install' | 'unsupported'

async function currentSubscription() {
  const registration = await navigator.serviceWorker?.getRegistration()
  return (await registration?.pushManager?.getSubscription()) ?? null
}

export async function pushState(): Promise<PushState> {
  if (isAppleMobile() && !isInstalled()) return 'install'
  if (!('Notification' in window) || !('PushManager' in window)) return 'unsupported'
  if (!(await navigator.serviceWorker?.getRegistration())) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  return Notification.permission === 'granted' && (await currentSubscription()) ? 'on' : 'off'
}

const toBase64Url = (key: ArrayBuffer | null) =>
  btoa(String.fromCharCode(...new Uint8Array(key ?? new ArrayBuffer(0))))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')

function register(subscription: PushSubscription) {
  const input = {
    endpoint: subscription.endpoint,
    keys: {
      p256dh: toBase64Url(subscription.getKey('p256dh')),
      auth: toBase64Url(subscription.getKey('auth')),
    },
  } satisfies PushSubscriptionInput
  return api<void>('/v1/push/subscription', { method: 'PUT', body: JSON.stringify(input) })
}

/** Al abrir la app: vuelve a registrar el dispositivo, por si el servidor lo olvidó. */
export async function refreshPush(): Promise<void> {
  if ((await pushState()) !== 'on') return
  const subscription = await currentSubscription()
  if (subscription) await register(subscription)
}

export async function testPush(): Promise<PushTestResult> {
  const subscription = await currentSubscription()
  if (!subscription) return 'gone'
  const { endpoint } = subscription
  const res = await api<{ result: PushTestResult }>('/v1/push/test', {
    method: 'POST',
    body: JSON.stringify({ endpoint }),
  })
  return res.result
}

/** Pide permiso y registra el dispositivo. Hay que llamarla desde un toque del usuario. */
export async function enablePush(key: string): Promise<PushState> {
  if ((await Notification.requestPermission()) !== 'granted') return pushState()
  const { pushManager } = await navigator.serviceWorker.ready
  const previous = await pushManager.getSubscription()
  // Si cambió la clave del servidor, la suscripción vieja ya no sirve.
  if (previous && toBase64Url(previous.options.applicationServerKey) !== key) {
    await previous.unsubscribe()
  }
  const subscription = await pushManager
    .subscribe({ userVisibleOnly: true, applicationServerKey: key })
    .catch(() => {
      throw new ApiError(
        0,
        'Este dispositivo no pudo activar los avisos. Probá de nuevo más tarde.',
      )
    })
  try {
    await register(subscription)
  } catch (e) {
    await subscription.unsubscribe()
    throw e
  }
  return 'on'
}

/** Primero en el dispositivo: aunque falle el pedido, deja de recibir avisos. */
export async function disablePush(): Promise<void> {
  const subscription = await currentSubscription()
  if (!subscription) return
  const { endpoint } = subscription
  await subscription.unsubscribe()
  await api<void>('/v1/push/subscription', { method: 'DELETE', body: JSON.stringify({ endpoint }) })
}
