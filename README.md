# pf-app

Aplicación de entrenamiento personalizado con IA: rutinas, registro de sesiones, objetivos, nutrición básica y un asistente que conoce el perfil y las restricciones físicas de cada usuario.

- Especificación funcional: [`Especificacion_funcional_app_entrenamiento_IA.pdf`](Especificacion_funcional_app_entrenamiento_IA.pdf)
- Plan de implementación: [`docs/PLAN_IMPLEMENTACION.md`](docs/PLAN_IMPLEMENTACION.md)
- Puesta en marcha (cuentas, secretos, despliegue): [`docs/SETUP.md`](docs/SETUP.md)
- Pruebas con usuarios y lista previa al lanzamiento: [`docs/PRUEBA_USUARIOS.md`](docs/PRUEBA_USUARIOS.md)
- Seguridad: [`docs/SEGURIDAD.md`](docs/SEGURIDAD.md)

## Stack

Vue 3 + TypeScript + Tailwind (PWA) · Hono sobre Cloudflare Workers · Supabase (Postgres + Auth) · Drizzle ORM · Cloudflare Pages y R2.

## Estructura

```
apps/web        PWA (Vue)
apps/api        API (Hono, Cloudflare Workers)
packages/shared Esquemas Zod, tipos, taxonomía de restricciones y del catálogo, plantillas de rutinas
packages/db     Esquema Drizzle, migraciones y seed del catálogo de ejercicios
```

## Desarrollo

Requiere Node.js 24 y pnpm 10.

```bash
pnpm install
pnpm dev         # web :5173 · api :8787
pnpm test
pnpm db:migrate  # aplica migraciones (necesita packages/db/.env)
pnpm db:seed     # carga o actualiza el catálogo de ejercicios
```

## Estado

| Fase                     | Estado                                                                   |
| ------------------------ | ------------------------------------------------------------------------ |
| 1 — Esqueleto que camina | ✅ Desplegada                                                            |
| 2 — Perfil y catálogo    | ✅ Desplegada (faltan los videos y la revisión profesional del catálogo) |
| 3 — Rutinas              | ✅ En `main` (falta la revisión profesional de las plantillas)           |
| 4 — Sesión y offline     | ✅ En `main` (falta probar en celulares reales)                          |
| 5 — Progreso y dashboard | ✅ En `main`                                                             |
| 6 — Asistente IA         | ✅ En `main`                                                             |
| 7 — Objetivos y avisos   | ✅ En `main` (falta probar los avisos en celulares reales)               |
| 8 — Pulido y lanzamiento | ✅ En `main` (faltan las pruebas con usuarios)                           |

El detalle de cada fase está en el [plan de implementación](docs/PLAN_IMPLEMENTACION.md#4-fases-de-desarrollo).
