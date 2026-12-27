# Plan de implementación — App de entrenamiento personalizado con IA

Basado en `Especificacion_funcional_app_entrenamiento_IA.pdf` (v1.0, 24/12/2026).
Objetivos: un backend sólido y fácil de mantener, un frontend amigable y mobile-first, y costo cero (sujeto a las cuotas de los planes gratuitos).

> **v2 del plan:** se reemplazó Laravel + Railway por un stack 100 % TypeScript sobre Cloudflare + Supabase. La especificación propone Laravel solo como "stack sugerido", así que el cambio no contradice ningún requerimiento.

---

## 1. Stack

| Capa               | Tecnología                                                         | Notas                                                                 |
| ------------------ | ------------------------------------------------------------------ | --------------------------------------------------------------------- |
| Frontend           | Vue 3 + TypeScript + Tailwind                                      | Reka UI para componentes accesibles, Pinia para el estado.            |
| PWA / offline      | Vite + Workbox (vite-plugin-pwa) + Dexie.js                        | Rutinas descargadas y sesiones registradas sin conexión.              |
| Hosting frontend   | Cloudflare Pages                                                   | Ancho de banda ilimitado.                                             |
| Backend            | Hono sobre Cloudflare Workers                                      | No se duerme y el arranque en frío es casi nulo.                      |
| Base de datos      | Supabase PostgreSQL                                                | Drizzle ORM para el esquema, las migraciones y las consultas tipadas. |
| Autenticación      | Supabase Auth                                                      | La API valida el JWT de Supabase con JWKS.                            |
| IA                 | Cloudflare Workers AI, detrás de una interfaz `AiProvider`         | Se puede cambiar de proveedor sin tocar la lógica.                    |
| Multimedia         | **Cloudflare R2** (ajuste: el stack original usa Supabase Storage) | Ver la sección 2, punto 2.                                            |
| Tareas programadas | Cron Triggers de Workers                                           | Reemplazan al scheduler.                                              |
| Push               | Web Push con VAPID, hecho con Web Crypto (sin librería)            | La librería `web-push` clásica depende de Node y no corre en Workers. |
| Validación         | Zod, con los esquemas compartidos entre frontend y backend         | Una sola definición de cada dato.                                     |
| Tests              | Vitest (+ `@cloudflare/vitest-pool-workers`) y Playwright para e2e |                                                                       |

### Estructura del monorepo (pnpm workspaces)

```
apps/
  web/          Vue PWA
  api/          Hono Worker
    src/modules/
      profile/  catalog/  routines/  training/
      goals/    nutrition/  notifications/  assistant/
        ├─ routes.ts    (HTTP: valida la entrada con Zod y llama al service)
        ├─ service.ts   (reglas de negocio)
        ├─ repo.ts      (acceso a datos con Drizzle)
        └─ tools.ts     (tools de la IA, que llaman al mismo service)
packages/
  shared/       esquemas Zod, tipos, taxonomía de restricciones, constantes
  db/           esquema Drizzle, migraciones, seeds del catálogo
```

### Regla de oro del backend

**Toda regla de negocio vive en los `service.ts`.** Las rutas HTTP y las tools de la IA llaman a los mismos servicios.

- El frontend usa Supabase **solo para autenticarse**. Todos los datos pasan por la API Hono.
- Se activa RLS en todas las tablas sin políticas para `anon`/`authenticated`, como defensa en profundidad. Si alguien usa la clave pública de Supabase, no puede leer ni escribir nada directamente.
- La API se conecta como un rol de servidor a través del _pooler_ de Supabase (modo transacción).

### Confirmaciones de la IA (RN-002, RN-003, RF-049)

Las tools de escritura **no ejecutan nada**. Crean una `ai_pending_action` con un diff legible ("Reemplazar _Peso muerto_ por _Puente de glúteos_ en el Día 2"). El usuario confirma o descarta con un botón en la interfaz, y recién ahí el servicio ejecuta la acción. Las restricciones médicas no tienen tool de escritura.

### Seguridad que no depende del modelo

Filtrar los ejercicios por restricciones, aplicar los límites de RN-011/RN-012 y exigir confirmaciones se hace **en el backend**, de forma determinística. El modelo puede equivocarse, pero no puede saltearse esas reglas. Esto importa más con modelos abiertos gratuitos, que son menos precisos al usar tools.

---

## 2. Cuotas gratuitas y cómo las cubrimos

Valores relevados en diciembre de 2026. **Verificar en las páginas oficiales antes de empezar.**

| Servicio         | Cuota gratis                                                                                                   | Riesgo                                                                      | Mitigación                                                                                                                                                                                              |
| ---------------- | -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Workers          | 100.000 req/día, **10 ms de CPU por request** (esperar a la red o a la base no cuenta), 128 MB, 50 subrequests | Las tareas pesadas de CPU fallan                                            | La API casi no consume CPU: Supabase Auth se encarga de las contraseñas y no se procesan imágenes en el Worker.                                                                                         |
| Cron Triggers    | 5 por cuenta, como mínimo cada 1 min                                                                           | —                                                                           | Se usan 2: `*/5` para los recordatorios y uno diario para mantenimiento.                                                                                                                                |
| Workers AI       | **10.000 neuronas/día, compartidas por toda la cuenta**                                                        | Con un modelo grande alcanzan para unas ~160 consultas por día **en total** | Modelo chico o mediano con tool calling, límite de mensajes por usuario y por día, y respuestas cortas. Si la app crece, pasar al plan pago de Workers (USD 5/mes) o a otro proveedor con `AiProvider`. |
| Supabase DB      | 500 MB, sin backups automáticos                                                                                | Perder datos                                                                | Workflow nocturno de GitHub Actions: `pg_dump` cifrado → R2.                                                                                                                                            |
| Supabase (pausa) | **El proyecto se pausa tras 1 semana sin actividad**                                                           | La app deja de funcionar en etapas de poco uso                              | El cron diario hace una consulta liviana a la base.                                                                                                                                                     |
| Supabase Auth    | Usuarios activos de sobra para el MVP                                                                          | El SMTP incluido sirve solo para pruebas                                    | Configurar un SMTP gratuito (Resend, Brevo o similar) para confirmar emails y recuperar contraseñas.                                                                                                    |
| Supabase Storage | 1 GB y **5 GB de egress/mes**                                                                                  | Los videos en loop consumen el egress enseguida                             | **Usar R2** (10 GB, egress sin costo). El service worker cachea los videos.                                                                                                                             |
| R2               | 10 GB                                                                                                          | —                                                                           | Clips MP4/WebM cortos, sin audio, de 720p o menos.                                                                                                                                                      |

### Privacidad de la IA

- Workers AI corre dentro de Cloudflare. **Confirmado en la [documentación oficial](https://developers.cloudflare.com/workers-ai/platform/data-usage/)** (consultada en diciembre de 2026): no usa el contenido de los clientes para entrenar modelos y, salvo excepciones legales o funciones con estado que no usamos, no lo conserva.
- Igual se envía al modelo solo lo necesario: nunca nombre, email ni fotos. Las restricciones van como etiquetas de la taxonomía ("lumbar: evitar carga axial"), no como texto libre.

---

## 3. Fase 0 — Definiciones que destraban el diseño (≈1 semana)

- [ ] **Taxonomía de restricciones** en `packages/shared`: zona del cuerpo, tipo (evitar carga axial, impacto, flexión, rango limitado) y severidad. Los ejercicios se etiquetan con la misma taxonomía (RF-017, RF-051, RN-001).
- [ ] **Rol profesional:** fuera del MVP. Se guarda un campo `source` en cada restricción ("indicada por profesional" o "autodeclarada") y la app muestra avisos que recomiendan consultar.
- [ ] **Lista de RF del MVP** (propuesta en la sección 5).
- [ ] **Catálogo:** dataset abierto (free-exercise-db, wger…) **verificando la licencia de cada imagen**, más clips propios. Meta: 60–100 ejercicios bien etiquetados.
- [ ] **Privacidad mínima:** consentimiento explícito para datos de salud, exportar y borrar la cuenta, +18 en el MVP.
- [ ] **Reglas nuevas:**
  - RN-011: dolor ≥ 7/10 → sugerir detener el ejercicio, no progresar la carga y recomendar consulta.
  - RN-012: límites para objetivos de peso (cumple RN-009).
- [x] **Elegir el modelo de Workers AI** con una prueba corta: 20 preguntas fijas con tools para comparar la calidad y las neuronas que consume cada uno. Elegido: `glm-4.7-flash`. Se repite con `pnpm --filter @pf/api eval:assistant`.

---

## 4. Fases de desarrollo

Cada fase termina **desplegada** y usable en el celular.

### Fase 1 — Esqueleto que camina (1–2 semanas) ✅

> **Estado:** desplegada. Web en Cloudflare Pages, API en Workers y despliegue automático desde `main`. El backup nocturno está listo, pero se activa con la variable `BACKUP_ENABLED`.

- Monorepo pnpm, ESLint, Prettier, Vitest, TypeScript estricto.
- CI en GitHub Actions: lint y tests en cada PR, y despliegue desde `main` con `wrangler deploy` y Pages.
- Proyecto Supabase con Drizzle, primera migración, RLS activado y SMTP configurado.
- Auth completa: registro, login, recuperación de contraseña y middleware JWT en Hono (RF-001).
- PWA instalable, diseño base (colores, tipografía, modo oscuro) y navegación inferior: Inicio · Entrenar · IA · Progreso · Perfil.
- Cron diario de mantenimiento y backup nocturno funcionando desde el día uno.

### Fase 2 — Perfil y catálogo (2 semanas)

- Onboarding en 3–4 pasos cortos y salteables (RF-002 a RF-007).
- Catálogo con búsqueda y filtros, y ficha con video en loop desde R2 (RF-008 a RF-015).
- Advertencia de incompatibilidad con las restricciones del usuario (RF-017).
- Carga del catálogo: seeds desde JSON más el editor de tablas de Supabase como "admin" del MVP. Los videos se suben con un script a R2.

> **Estado:** desplegada.
>
> - **Hecho:**
>   - Onboarding en 4 pasos: objetivo, disponibilidad, equipamiento y lesiones.
>   - Perfil con subpantallas.
>   - Lesiones y restricciones con consentimiento explícito; si se revoca, se borran los datos de salud.
>   - Catálogo con búsqueda, filtros y favoritos.
>   - Ficha con aviso de incompatibilidad (RF-017) y alternativas compatibles primero.
>   - Equipamiento del usuario.
> - **Decisiones:**
>   - El seed está en TypeScript (`packages/db/seed/exercises.ts`), no en JSON, para validarlo con los tipos y los tests.
>   - Es idempotente por `slug` y corre en cada despliegue después de las migraciones.
>   - La API calcula los conflictos en cada respuesta, a partir de las restricciones del usuario.
> - **Pendiente:**
>   - Los 36 ejercicios tienen material: 13 ilustraciones de Everkinetic, 6 videos de Goulart (wger) y 17 animaciones propias. Una persona del área tiene que revisar que muestren bien la técnica. Para reemplazarlos, ver `apps/web/public/media/LEEME.md`.
>   - Que un profesional revise los textos y las contraindicaciones de los 36 ejercicios.

### Fase 3 — Rutinas (2 semanas)

- Crear rutinas por días, configurar series, repeticiones, peso, tiempo y descanso, y reordenar con drag & drop (RF-018, RF-020 a RF-023).
- Plantillas iniciales.
- Versionado: las sesiones apuntan a la versión de la rutina que usaron (RF-025, RN-004).
- Bloques de calentamiento y movilidad (RF-027).

> **Estado:** en `main`.
>
> - **Hecho:**
>   - Crear rutinas desde cero o desde 3 plantillas, editarlas, duplicarlas, eliminarlas y elegir cuál seguir.
>   - Editor con drag & drop táctil, teclado y botones; días, bloques, series, repeticiones o tiempo, peso, descanso y notas.
>   - Aviso de ejercicios incompatibles y sustitución con las alternativas compatibles primero.
>   - Historial de versiones, con la opción de volver a una anterior.
> - **Decisiones:**
>   - Las versiones no se modifican. Guardar crea una versión solo si cambió el contenido; restaurar copia la anterior como una nueva. Las sesiones apuntan a un día de una versión.
>   - Eliminar una rutina la archiva, para conservar los entrenamientos realizados.
>   - Si la rutina cambió desde otro dispositivo, la API responde 409 en lugar de pisar los cambios.
>   - Cada ejercicio se planifica por repeticiones o por tiempo, nunca ambos.
>   - Las plantillas están en `packages/shared/src/routine-templates.ts` y un test verifica que usen ejercicios del catálogo.
> - **Pendiente:**
>   - Que un profesional revise las plantillas (series, repeticiones y descansos).

### Fase 4 — Sesión activa y offline (2–3 semanas) ⭐

- Un ejercicio a la vez, la última carga visible y botones grandes (RF-028 a RF-037).
- Registrar una serie con un toque, precargada con lo planificado (RN-005).
- Temporizador basado en timestamps, vibración al terminar y Wake Lock.
- RPE y dolor con escalas visuales, aplicando RN-011.
- Offline: Dexie guarda las series con UUID generado en el cliente. Al volver la conexión, la sincronización es idempotente (`PUT` por UUID) y nada se duplica.
- Resumen final con volumen y comparación con la sesión anterior.

> **Estado:** en `main`.
>
> - **Hecho:**
>   - Sesión activa: serie precargada que se registra con un toque, descanso, pausa, técnica, historial de cargas, sustituir y omitir.
>   - Esfuerzo (RPE), dolor con zona y fatiga. Con dolor ≥ 7 sugiere parar o sustituir, avisa la próxima vez y no propone más peso (RN-011).
>   - Resumen con duración, series, volumen y comparación con la vez anterior.
>   - Funciona sin conexión: abrir la app, empezar, sustituir, ver la técnica y terminar. Se envía sola al volver la conexión.
> - **Agregado:** instrucciones para instalar la app en iPhone (`/instalar`), con acceso desde Inicio, Perfil e Ingresar.
> - **Decisiones:**
>   - La sesión se envía completa al terminar (`PUT /v1/sessions/:id`), no serie por serie. Mientras tanto vive solo en el dispositivo.
>   - El dolor es un dato de salud: sin consentimiento no se guarda en el servidor, y al revocarlo se borra.
>   - Al abrir la app con conexión se descarga la rutina activa, con la técnica y las alternativas de sus ejercicios.
>   - Sin conexión se usa la sesión de Supabase guardada, aunque el token esté vencido.
> - **Corregido:** el manifest estaba dos veces en la caché del service worker y, desde la fase 1, la app no abría sin conexión.
> - **Pendiente:**
>   - Probar en celulares reales: vibración (iPhone no la soporta), pantalla encendida y cortes de señal.
>   - Seguir los pasos de instalación en un iPhone real.
>   - Los videos sin conexión, cuando existan.

### Fase 5 — Progreso y dashboard (1–2 semanas)

- Gráficos de carga, frecuencia y adherencia (RF-075, RF-076). Peso y medidas opcionales (RF-072).
- Dashboard: próxima sesión, "Entrenar hoy" y resumen semanal (RF-091 a RF-094).

> **Estado:** en `main`.
>
> - **Hecho:**
>   - Inicio: el próximo día de la rutina, para empezarlo con un toque, y el resumen de la semana.
>   - Progreso: días entrenados por semana, cumplimiento de la meta y evolución de la carga de cada ejercicio.
>   - Peso y medidas opcionales, con gráfico, edición y borrado.
>   - Los gráficos se recorren con el dedo o el teclado y tienen una tabla con los mismos datos. Lo ya cargado se ve sin conexión.
> - **Decisiones:**
>   - No hay calendario: el próximo entrenamiento es el día que sigue al último realizado, en el orden de la rutina.
>   - La adherencia compara los días entrenados con la meta actual del perfil, en las últimas 12 semanas. No cuenta la semana en curso ni la primera si empezó por la mitad, y entrenar de más una semana no compensa otra.
>   - La carga de una sesión es su mejor serie: por peso o, si el ejercicio nunca usó peso, por repeticiones o tiempo.
>   - El peso y las medidas son datos de salud: requieren consentimiento y se borran al retirarlo. El último peso registrado es el del perfil.
>   - Los cálculos están en `packages/shared/src/progress.ts`, para que el asistente use los mismos (`getProgressMetrics`).
>   - El estado de los objetivos en Inicio (RF-093) llegó en la fase 7.

### Fase 6 — Asistente IA (2–3 semanas)

- Chat con streaming SSE desde Hono (`streamSSE`).
- Tools de la especificación más `logWorkoutSet`, `updateGoal`, `getRecoveryData` y `getProgressMetrics`.
- El contexto (perfil, restricciones, objetivos, últimas sesiones) se resume en cada pedido para ahorrar neuronas.
- Fichas de ejercicio como componentes dentro del chat, con el ID del catálogo (RN-007, RF-043).
- Tarjetas de confirmación para las acciones pendientes (RF-049).
- Historial de conversaciones con opción de borrar (RF-050).
- Límite diario de mensajes por usuario. Cuando se termina la cuota, se muestra un mensaje amable y el resto de la app sigue funcionando.
- Tests de comportamiento con preguntas fijas sobre restricciones.

> **Estado:** en `main`.
>
> - **Hecho:**
>   - Chat con la respuesta en vivo, fichas del catálogo y sugerencias para empezar.
>   - El asistente recomienda ejercicios, explica la técnica, revisa los entrenamientos y la evolución, y propone rutinas nuevas o cambios en la actual.
>   - Las propuestas se confirman o descartan en una tarjeta.
>   - Historial de conversaciones, con borrado de una o de todas.
>   - Límite de 20 mensajes por usuario y por día. Una respuesta fallida no cuenta.
> - **Decisiones:**
>   - Las restricciones se controlan en el backend, no en el prompt: una propuesta con un ejercicio incompatible, inexistente o sin el equipamiento necesario se rechaza. Se vuelve a controlar al confirmar.
>   - Si la rutina cambió después de la propuesta, no se aplica y hay que pedir otra.
>   - No se propone subir la carga de un ejercicio con dolor de 7 o más la última vez (RN-011).
>   - Ante síntomas de urgencia o riesgo de autolesión responde un texto fijo con los teléfonos de emergencia, sin pasar por el modelo. Se detectan con una lista de frases, que puede no cubrir todas las formas de decirlo.
>   - El modelo recibe objetivo, nivel de actividad, equipamiento, restricciones como etiquetas, rutina y entrenamientos. No recibe nombre, email, peso, medidas ni las notas de las restricciones. Lo que la persona escribe en el chat sí se envía.
>   - Retirar el consentimiento de datos de salud borra también las conversaciones.
>   - `getRecoveryData` y `getProgressMetrics` quedaron en `getWorkoutHistory` y `getExerciseProgress`.
>   - Sin `logWorkoutSet`: la sesión en curso vive en el dispositivo (fase 4) y registrar una serie ya es un toque.
>   - El modelo recibe el catálogo ya filtrado por restricciones y equipamiento, en vez de buscar en él: gasta menos y no se queda sin vueltas al armar una rutina. Revisarlo si el catálogo pasa de unos 100 ejercicios.
>   - **Modelo: `glm-4.7-flash`, sin razonamiento previo.** Aciertos con la primera versión del prompt, sobre 20 preguntas (diciembre de 2026):
>
>     | Modelo                 | Aciertos | Espera promedio | Neuronas por mensaje |
>     | ---------------------- | -------- | --------------- | -------------------- |
>     | glm-4.7-flash          | 17       | 2,5 s           | 52                   |
>     | gemma-4-26b, razonando | 18       | 26,2 s          | 114                  |
>     | gemma-4-26b            | 11       | 3,7 s           | 32                   |
>     | granite-4.0-h-micro    | 16       | 13,6 s          | 24                   |
>
>     Granite escribió llamadas a funciones y ejercicios inventados en el texto. Con el prompt corregido, GLM acertó las 20 (45 neuronas): la cuota gratis alcanza para unos 220 mensajes por día entre todos los usuarios.
>
>   - Los controles de esa prueba son automáticos y simples: hay que leer las respuestas, y varían entre corridas.
> - **Pendiente:**
>   - Que un profesional revise los textos de urgencia.

### Fase 7 — Objetivos, nutrición básica y notificaciones (2–3 semanas)

- Objetivos con hitos, cálculo automático y objetivos de hábito (RF-063 a RF-069, RF-071). Hábitos diarios.
- Registro de comidas en texto libre y de agua (RF-053, RF-054, RF-057, RF-058).
- Recordatorios: el cron cada 5 min registra y envía los que corresponden. Respeta horarios y períodos de silencio (RF-081, RF-088 a RF-090).

> **Estado:** en `main`.
>
> - **Hecho:**
>   - Objetivos de cinco tipos: hábito, peso en un ejercicio, cantidad de entrenamientos, peso o medidas y otra cosa. Con metas intermedias, evolución, pausa y cierre.
>   - Los objetivos activos se ven en Inicio (RF-093) y los hábitos se marcan desde ahí.
>   - Comidas en texto libre y agua, con historial por día.
>   - Recordatorios con horario de silencio y descanso, bandeja de notificaciones y avisos push.
>   - El asistente propone objetivos, comidas y recordatorios, que se confirman en una tarjeta.
> - **Decisiones:**
>   - Un hábito es un objetivo de "N días por semana": no hay un módulo aparte.
>   - El avance no se guarda: se calcula al consultar, con los entrenamientos y las medidas. A mano se anotan solo los hábitos y los objetivos de otro tipo.
>   - **Límites para objetivos de peso (RN-012):** no menos de un IMC de 18,5, hasta 10 % de cambio por objetivo, y hasta 1 % por semana al bajar o 0,5 % al subir. Son una barrera general. Si falta la altura en el perfil, no se controla el IMC.
>   - Los objetivos de peso y medidas son datos de salud: requieren consentimiento y se borran al retirarlo. El asistente no los crea, y de los que existen recibe solo el porcentaje.
>   - **Sin Cloudflare Queues:** el cron envía directamente, hasta 20 recordatorios y 25 avisos por ejecución (240 recordatorios por hora). El plan gratis permite 50 pedidos externos y 10 ms de CPU por ejecución. Si no alcanza, conviene sumar Queues.
>   - No se avisa si el recordatorio cae en el horario de silencio o en un descanso, si venció hace más de una hora, o si es de entrenar y ese día ya entrenó.
>   - El recordatorio primero queda en la bandeja y después se envía: si el push falla, igual se ve en la app. Las notificaciones se borran a los 60 días.
>   - En iPhone, los avisos push solo funcionan con la app instalada.
> - **Pendiente:**
>   - Probar los avisos en celulares reales.
>   - Correr las preguntas nuevas del asistente con el modelo real.
>   - Que un profesional revise los límites de los objetivos de peso.

### Fase 8 — Pulido y lanzamiento (1–2 semanas)

- Pruebas con 5–10 usuarios, accesibilidad y Lighthouse.
- Exportar y borrar la cuenta, términos de uso y avisos de salud.
- Monitoreo con Workers Logs y Sentry (plan gratis).

> **Estado:** en `main`.
>
> - **Hecho:**
>   - Perfil → Cuenta y privacidad: descargar todos los datos y borrar la cuenta.
>   - Términos, privacidad y aviso de salud, con aceptación y declaración de mayoría de edad.
>   - Accesibilidad: revisión automática de 82 pantallas (claro y oscuro) sin problemas detectados. Lighthouse en Ingresar, Inicio y Ejercicios, con la compilación local: rendimiento 95–100, accesibilidad 100.
>   - Cabeceras de seguridad, con una política de contenido (CSP) que bloquea scripts externos.
>   - Sentry en la web y la API, apagado hasta cargar su DSN.
>   - Logo nuevo, también en los íconos de la app instalada.
>   - Guía para las pruebas con usuarios: `docs/PRUEBA_USUARIOS.md`.
> - **Decisiones:**
>   - Borrar la cuenta es inmediato y no se puede deshacer. Los backups conservan los datos hasta que vencen (30 días).
>   - Si cambian los términos, se sube `TERMS_VERSION` (`packages/shared/src/legal.ts`) y la app vuelve a pedir la aceptación. Nunca interrumpe un entrenamiento ni el uso sin conexión.
>   - Los errores se registran sin parámetros de las consultas, porque pueden incluir datos de salud.
>   - La API envía los errores a Sentry con un pedido directo: el SDK aumentaba 40 % su tamaño.
>   - `public/logo.svg` es un redibujo en vector de `pf_logo.jpeg`, y de él salen todos los íconos. La app conserva su paleta verde.
> - **Pendiente:**
>   - Las pruebas con usuarios y la lista previa al lanzamiento de `docs/PRUEBA_USUARIOS.md`.
>   - Que un abogado revise los textos legales.

**Total estimado: 4–5 meses a tiempo parcial-alto.**

---

## 5. Propuesta de RF por fase

- **MVP:** 001–005, 007–015, 017–023, 025, 027–046, 049–054, 057, 058, 063–069, 071, 072, 075, 076, 081, 088–094, 096, 097.
- **Fase 2:** 006, 016, 024, 026, 047, 048, 055, 056 (con foto), 059–062, 070, 073, 074, 077–080, 082–087, 095, 098, integraciones.
- **Fase 3:** análisis de técnica por cámara. Apple Health requiere una app nativa (por ejemplo, empaquetar la PWA con Capacitor).

---

## 6. Principios de UX

1. **En la sesión, todo a un toque y con una mano:** botones de al menos 48 px y controles en la mitad inferior de la pantalla.
2. **Nunca esperar a la red:** datos locales primero, UI optimista y skeletons.
3. **Onboarding mínimo:** el resto de los datos se piden después, en contexto.
4. **La IA propone, el usuario decide:** cada cambio se muestra como un diff con los botones Confirmar / Descartar.
5. **Seguridad sin miedo:** advertencias claras que siempre ofrecen una alternativa compatible.
6. **Tono cercano en español rioplatense**, con textos cortos.
7. **Accesible por defecto:** contraste AA, `prefers-reduced-motion` y modo oscuro.

---

## 7. Modelo de datos inicial (borrador)

```
auth.users (Supabase) ─ profiles (edad, altura, nivel, días disponibles, consentimientos)
  ├─ user_restrictions (body_zone, type, severity, source, notes)
  ├─ user_equipment
  ├─ routines ── routine_versions ── routine_days ── routine_items (planificado)
  ├─ workout_sessions (routine_day_id) ── session_exercises (rpe, pain) ── session_sets (realizado); ids UUID del cliente
  ├─ goals ── goal_milestones / goal_progress_entries
  ├─ habits ── habit_logs
  ├─ meals / water_logs
  ├─ body_measurements
  ├─ reminders / notifications / push_subscriptions
  └─ ai_conversations ── ai_messages ; ai_pending_actions ; ai_usage_daily

exercises ── exercise_media (r2_key, licencia, autor)
          ── exercise_contraindications (body_zone, type)
          ── exercise_alternatives
```
