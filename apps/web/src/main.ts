import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './App.vue'
import { startMonitoring } from './lib/monitoring'
import { router } from './router'
import './style.css'

// Pide que el navegador no borre los entrenamientos sin sincronizar si falta espacio.
void navigator.storage?.persist?.().catch(() => {})

const app = createApp(App).use(createPinia()).use(router)
startMonitoring(app)
app.mount('#app')
