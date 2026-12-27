import type { App } from 'vue'

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi

/** Dirección sin parámetros ni identificadores. */
export const cleanUrl = (url: string) => url.split(/[?#]/)[0]!.replace(UUID, ':id')

/**
 * Errores inesperados a Sentry, solo si hay `VITE_SENTRY_DSN`. Se carga aparte para no demorar el
 * inicio. No envía quién es la persona, qué tocó ni el contenido de las pantallas: los textos de los
 * botones pueden nombrar una lesión.
 */
export function startMonitoring(app: App) {
  const dsn = import.meta.env.VITE_SENTRY_DSN
  if (!dsn) return
  void import('@sentry/vue').then((Sentry) => {
    Sentry.init({
      app,
      dsn,
      // Por defecto, el SDK junta todo esto.
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: false,
        httpBodies: [],
        urlQueryParams: false,
      },
      attachProps: false,
      integrations: (defaults) => defaults.filter((i) => i.name !== 'Breadcrumbs'),
      beforeSend(event) {
        delete event.user
        delete event.breadcrumbs
        if (event.request) event.request = { url: cleanUrl(event.request.url ?? '') }
        return event
      },
    })
  })
}
