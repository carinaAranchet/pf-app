import type { PushSubscriptionInput } from '@pf/shared'

/**
 * Web Push con Web Crypto, sin dependencias: cifrado del mensaje (RFC 8291 y 8188) e identificación
 * del servidor con VAPID (RFC 8292).
 */
type Bytes = Uint8Array<ArrayBuffer>
const encoder = new TextEncoder()

export function fromBase64Url(text: string): Bytes {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, ''))
  return Uint8Array.from(binary, (c) => c.charCodeAt(0))
}
export function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}
function concat(...parts: Uint8Array[]): Bytes {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}

const P256 = { name: 'ECDH', namedCurve: 'P-256' } as const

async function hkdf(salt: Bytes, secret: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt, info },
    key,
    length * 8,
  )
  return new Uint8Array(bits)
}

/** Las claves y la sal se generan en cada envío; los parámetros existen para probar con el RFC. */
export async function encrypt(
  message: string,
  keys: PushSubscriptionInput['keys'],
  serverKeys?: CryptoKeyPair,
  salt: Bytes = crypto.getRandomValues(new Uint8Array(16)),
): Promise<Bytes> {
  const local =
    serverKeys ?? ((await crypto.subtle.generateKey(P256, true, ['deriveBits'])) as CryptoKeyPair)
  const localPublic = new Uint8Array(
    (await crypto.subtle.exportKey('raw', local.publicKey)) as ArrayBuffer,
  )
  const remotePublic = fromBase64Url(keys.p256dh)
  const remote = await crypto.subtle.importKey('raw', remotePublic, P256, false, [])
  const shared = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'ECDH', public: remote } as unknown as SubtleCryptoDeriveKeyAlgorithm,
      local.privateKey,
      256,
    ),
  )
  const keyInfo = concat(encoder.encode('WebPush: info\0'), remotePublic, localPublic)
  const secret = await hkdf(fromBase64Url(keys.auth), shared, keyInfo, 32)
  const contentKey = await hkdf(
    salt,
    secret,
    encoder.encode('Content-Encoding: aes128gcm\0') as Bytes,
    16,
  )
  const nonce = await hkdf(salt, secret, encoder.encode('Content-Encoding: nonce\0') as Bytes, 12)
  const key = await crypto.subtle.importKey('raw', contentKey, 'AES-GCM', false, ['encrypt'])
  // 0x02 marca el último (y único) registro.
  const plain = concat(encoder.encode(message), new Uint8Array([2]))
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, plain)
  const header = new Uint8Array(21)
  header.set(salt)
  new DataView(header.buffer).setUint32(16, 4096)
  header[20] = localPublic.length
  return concat(header, localPublic, new Uint8Array(cipher))
}

/** Clave pública para que el navegador se suscriba. `privateKey` es el JWK guardado como secreto. */
export function publicKeyOf(privateKey: string): string {
  const { x, y } = JSON.parse(privateKey) as JsonWebKey
  return toBase64Url(concat(new Uint8Array([4]), fromBase64Url(x!), fromBase64Url(y!)))
}

export async function vapidHeader(
  endpoint: string,
  privateKey: string,
  subject: string,
  now = Date.now(),
): Promise<string> {
  const jwk = JSON.parse(privateKey) as JsonWebKey
  const algorithm = { name: 'ECDSA', namedCurve: 'P-256' }
  const key = await crypto.subtle.importKey(
    'jwk',
    { kty: jwk.kty!, crv: jwk.crv!, x: jwk.x!, y: jwk.y!, d: jwk.d! },
    algorithm,
    false,
    ['sign'],
  )
  const part = (value: unknown) => toBase64Url(encoder.encode(JSON.stringify(value)))
  const claims = {
    aud: new URL(endpoint).origin,
    exp: Math.floor(now / 1000) + 12 * 60 * 60,
    sub: subject,
  }
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part(claims)}`
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    encoder.encode(unsigned),
  )
  return `vapid t=${unsigned}.${toBase64Url(new Uint8Array(signature))}, k=${publicKeyOf(privateKey)}`
}

/** Servicios push de los navegadores. El servidor no debe llamar a cualquier dirección. */
const PUSH_HOSTS =
  /^(fcm\.googleapis\.com|web\.push\.apple\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com)$/
export function isPushEndpoint(endpoint: string): boolean {
  const url = new URL(endpoint)
  return url.protocol === 'https:' && !url.port && PUSH_HOSTS.test(url.hostname)
}

/** Devuelve 'gone' si el dispositivo ya no recibe avisos y hay que olvidarlo. */
export async function sendPush(
  subscription: PushSubscriptionInput,
  message: string,
  authorization: string,
): Promise<'ok' | 'gone' | 'error'> {
  try {
    const res = await fetch(subscription.endpoint, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        Authorization: authorization,
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        // Pasada una hora, un recordatorio ya no sirve.
        TTL: '3600',
        // Con prioridad normal, Android los demora mientras la pantalla está apagada.
        Urgency: 'high',
      },
      body: await encrypt(message, subscription.keys),
      signal: AbortSignal.timeout(10_000),
    })
    if (res.ok) return 'ok'
    if (res.status === 404 || res.status === 410) return 'gone'
    console.error('[push]', new URL(subscription.endpoint).host, res.status, await res.text())
  } catch (e) {
    console.error('[push]', e)
  }
  return 'error'
}
