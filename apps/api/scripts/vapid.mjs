// Genera la clave de los avisos push. Se guarda una sola vez como secreto: si cambia, cada
// dispositivo tiene que volver a activar los avisos.
//   pnpm --silent --filter @pf/api vapid | pnpm --filter @pf/api exec wrangler secret put VAPID_PRIVATE_KEY
const { privateKey } = await crypto.subtle.generateKey(
  { name: 'ECDSA', namedCurve: 'P-256' },
  true,
  ['sign', 'verify'],
)
const { kty, crv, x, y, d } = await crypto.subtle.exportKey('jwk', privateKey)
console.log(JSON.stringify({ kty, crv, x, y, d }))
