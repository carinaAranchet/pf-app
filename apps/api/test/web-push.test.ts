import { expect, it } from 'vitest'
import {
  encrypt,
  fromBase64Url,
  isPushEndpoint,
  publicKeyOf,
  toBase64Url,
  vapidHeader,
} from '../src/lib/web-push'

// Ejemplo del apéndice A del RFC 8291.
const AS_PUBLIC =
  'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8'
const AS_PRIVATE = 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'
const coordinate = (from: number) =>
  toBase64Url(fromBase64Url(AS_PUBLIC).slice(1 + from, 33 + from))
const jwk = { kty: 'EC', crv: 'P-256', x: coordinate(0), y: coordinate(32) }
const curve = { name: 'ECDH', namedCurve: 'P-256' }

it('cifra igual que el ejemplo del RFC 8291', async () => {
  const keys = {
    publicKey: await crypto.subtle.importKey('jwk', jwk, curve, true, []),
    privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: AS_PRIVATE }, curve, true, [
      'deriveBits',
    ]),
  }
  const body = await encrypt(
    'When I grow up, I want to be a watermelon',
    {
      p256dh:
        'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
      auth: 'BTBZMqHH6r4Tts7J_aSIgg',
    },
    keys as CryptoKeyPair,
    fromBase64Url('DGv6ra1nlYgDCS1FRnbzlw'),
  )
  expect(toBase64Url(body)).toBe(
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
  )
})

it('firma VAPID verificable con la clave publicada', async () => {
  const key = JSON.stringify({ ...jwk, d: AS_PRIVATE })
  expect(publicKeyOf(key)).toBe(AS_PUBLIC)
  const now = Date.parse('2026-12-27T12:00:00Z')
  const header = await vapidHeader('https://fcm.googleapis.com/fcm/x', key, 'https://a.dev', now)
  const [, head, claims, signature] = /^vapid t=(.+)\.(.+)\.(.+), k=/.exec(header)!
  expect(JSON.parse(atob(claims!))).toEqual({
    aud: 'https://fcm.googleapis.com',
    exp: now / 1000 + 43_200,
    sub: 'https://a.dev',
  })
  const verifier = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['verify'],
  )
  const valid = await crypto.subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    verifier,
    fromBase64Url(signature!),
    new TextEncoder().encode(`${head}.${claims}`),
  )
  expect(valid).toBe(true)
})

it('solo acepta servicios push conocidos', () => {
  for (const ok of [
    'https://fcm.googleapis.com/fcm/send/x',
    'https://web.push.apple.com/x',
    'https://updates.push.services.mozilla.com/wpush/v2/x',
    'https://wns2-by3p.notify.windows.com/w/?token=x',
  ])
    expect(isPushEndpoint(ok)).toBe(true)
  for (const bad of [
    'http://fcm.googleapis.com/x',
    'https://fcm.googleapis.com:8443/x',
    'https://fcm.googleapis.com.evil.com/x',
    'https://localhost/x',
    'https://evil.com/web.push.apple.com',
  ])
    expect(isPushEndpoint(bad)).toBe(false)
})
