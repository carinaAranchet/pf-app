import { z } from 'zod'

// Mensajes de validación en español para frontend y API.
// Sin `jitless`, Zod prueba compilar los esquemas con eval, que ni Workers ni la política de
// seguridad de la web (public/_headers) permiten.
z.config({ ...z.locales.es(), jitless: true })
