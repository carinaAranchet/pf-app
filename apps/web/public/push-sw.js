// Se suma al service worker generado (workbox.importScripts en vite.config.ts).
self.addEventListener('push', (event) => {
  const { title, body, url } = event.data.json()
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/pwa-192x192.png',
      // Un aviso nuevo igual reemplaza al anterior, en lugar de acumularse.
      tag: title,
      data: { url },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const { url } = event.notification.data
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: 'window' })
      if (!open) return self.clients.openWindow(url)
      // Con la app abierta se navega sin recargarla (ver App.vue).
      await open.focus()
      open.postMessage({ type: 'navigate', url })
    })(),
  )
})
