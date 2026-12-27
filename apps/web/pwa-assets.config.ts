import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// El mismo fondo del logo, para que los íconos sin transparencia no muestren un borde.
const background = '#0c1322'

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    // Android recorta el ícono "maskable": el margen deja las letras dentro de la zona segura.
    maskable: { sizes: [512], padding: 0.15, resizeOptions: { background } },
    apple: { sizes: [180], padding: 0, resizeOptions: { background } },
  },
  images: ['public/logo.svg'],
})
