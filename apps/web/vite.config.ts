import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    vue(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // Genera los íconos PNG a partir de public/logo.svg (ver pwa-assets.config.ts).
      pwaAssets: { config: true, overrideManifestIcons: true },
      manifest: {
        name: 'PF — Entrenamiento personalizado',
        short_name: 'PF',
        description: 'Planificá, registrá y seguí tus entrenamientos.',
        lang: 'es-AR',
        theme_color: '#0b7a5f',
        background_color: '#0c1322',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
      },
      workbox: {
        navigateFallback: '/index.html',
        // Sin webmanifest: el plugin ya lo agrega, y repetido rompe toda la caché sin conexión.
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        // Notificaciones push.
        importScripts: ['/push-sw.js'],
        globIgnores: ['push-sw.js', 'media/**'],
        // Las imágenes de los ejercicios no se bajan todas juntas: quedan guardadas al verlas.
        runtimeCaching: [
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/media/'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'media', expiration: { maxEntries: 80 } },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
})
