# Puesta en marcha

Pasos únicos para crear las cuentas y conectar todo. Se hacen una sola vez.

## 0. Requisitos locales

- **Node.js 24 LTS** (mínimo 22.22). Wrangler y jsdom no funcionan con versiones anteriores. Verificar con `node -v`.
- pnpm 10 (`corepack enable` lo activa a partir de `packageManager` en `package.json`).

```bash
pnpm install
```

## 1. Supabase (base de datos y auth)

1. Crear un proyecto en [supabase.com](https://supabase.com) (plan Free). Conviene elegir la región más cercana a los usuarios (por ejemplo, São Paulo).
2. **Claves de firma JWT:** en _Project Settings → JWT Keys_, confirmar que la clave activa sea asimétrica (ECC P-256 o RSA). Si el proyecto usa la clave "Legacy HS256", migrar a las nuevas _JWT Signing Keys_. La API valida los tokens con el JWKS público (`/auth/v1/.well-known/jwks.json`) y no usa ningún secreto compartido.
3. **Cadenas de conexión** (botón _Connect_):
   - _Transaction pooler_ (puerto **6543**) → la usa la API.
   - _Session pooler_ (puerto **5432**) → la usan las migraciones y los backups.
4. **Auth → URL Configuration:**
   - _Site URL_: `https://<tu-proyecto>.pages.dev`
   - _Redirect URLs_: `http://localhost:5173/**` y `https://<tu-proyecto>.pages.dev/**`
5. **Auth → SMTP:** configurar un SMTP propio (Resend, Brevo o similar con plan gratis). El SMTP que trae Supabase sirve solo para pruebas y tiene límites muy bajos.
6. **Auth → Emails:** traducir al español las plantillas de _Confirm signup_ y _Reset password_.
7. Correr las migraciones:
   ```bash
   cp packages/db/.env.example packages/db/.env   # completar con el Session pooler
   pnpm db:migrate
   pnpm db:seed
   ```
   `db:migrate` crea las tablas (perfil, equipamiento, restricciones y catálogo), activa RLS en todas, crea la FK a `auth.users` y agrega el trigger que crea el perfil al registrarse. `db:seed` carga o actualiza el catálogo de ejercicios de `packages/db/seed/exercises.ts`. Se puede correr las veces que haga falta: actualiza cada ejercicio por su `slug`.

## 2. Cloudflare (API, web, multimedia, backups)

1. Crear una cuenta en [cloudflare.com](https://dash.cloudflare.com) (plan Free) y en la terminal correr `pnpm --filter @pf/api exec wrangler login`.
2. **API (Worker):**
   - En `apps/api/wrangler.jsonc`, completar `SUPABASE_URL` y `ALLOWED_ORIGINS`.
   - Cargar el secreto con la URL del _Transaction pooler_:
     ```bash
     cd apps/api
     pnpm exec wrangler secret put DATABASE_URL
     ```
   - Para desarrollo local: `cp .dev.vars.example .dev.vars` y completarlo.
   - **Asistente:** usa Workers AI con el binding `AI`, que no necesita claves ni secretos. El modelo se elige en `AI_MODEL` (`apps/api/wrangler.jsonc`). El plan gratis incluye 10.000 neuronas por día para toda la cuenta, y se renuevan a las 21 h de Argentina.
   - **Avisos push:** generar la clave una sola vez y cargarla como secreto, desde la raíz del proyecto (en Git Bash):

     ```bash
     pnpm --silent --filter @pf/api vapid | pnpm --filter @pf/api exec wrangler secret put VAPID_PRIVATE_KEY
     ```

     Si se cambia, cada dispositivo tiene que volver a activar los avisos. Sin este secreto los recordatorios aparecen solo dentro de la app.
3. **Web (Pages):** crear el proyecto una vez con `pnpm exec wrangler pages project create pf-app --production-branch=main`.
4. **R2:** crear dos buckets, `pf-media` (videos del catálogo, desde la Fase 2) y `pf-backups`. En _R2 → Manage API tokens_, crear un token con permiso _Object Read & Write_ limitado a `pf-backups`.
   - En `pf-backups`, agregar una regla de ciclo de vida que borre los objetos de más de 30 días.
5. **Token para CI:** en _My Profile → API Tokens_, crear uno con los permisos _Workers Scripts: Edit_ y _Cloudflare Pages: Edit_. Si el despliegue de la API falla por permisos al usar Workers AI, agregar _Workers AI: Read_.

## 3. Desarrollo local

```bash
cp apps/web/.env.example apps/web/.env.local   # completar
pnpm dev            # web en :5173 y API en :8787
```

La API en local usa Workers AI de la cuenta real, también su cuota: hay que haber corrido `wrangler login` (paso 2.1).

Comandos útiles:

| Comando                                | Qué hace                                                                                                                   |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `pnpm lint` / `pnpm format`            | ESLint y Prettier                                                                                                          |
| `pnpm typecheck`                       | TypeScript en todo el monorepo                                                                                             |
| `pnpm test`                            | Vitest en todos los paquetes                                                                                               |
| `pnpm --filter @pf/api eval:assistant` | Compara modelos de IA con 20 preguntas fijas. **Consume la cuota diaria**; deja las respuestas en `apps/api/eval/results/` |
| `pnpm db:generate`                     | Genera una migración a partir de `packages/db/src/schema.ts`                                                               |
| `pnpm db:migrate`                      | Aplica las migraciones pendientes                                                                                          |
| `pnpm db:seed`                         | Carga o actualiza el catálogo de ejercicios (idempotente)                                                                  |

## 4. GitHub (CI/CD y backups)

En _Settings → Secrets and variables → Actions_ del repositorio:

**Secrets**

| Nombre                                      | Valor                                                                                                                |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`                      | El token de Cloudflare del paso 2.5                                                                                  |
| `CLOUDFLARE_ACCOUNT_ID`                     | Lo muestra el panel de Cloudflare (barra lateral derecha en _Workers_)                                               |
| `MIGRATIONS_DATABASE_URL`                   | La URL del Session pooler de Supabase                                                                                |
| `BACKUP_PASSPHRASE`                         | Una frase larga y aleatoria. **Guardarla en un gestor de contraseñas**: sin ella no se pueden restaurar los backups. |
| `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | Del token de R2 del paso 2.4                                                                                         |

**Variables**

| Nombre                     | Valor                                                                                     |
| -------------------------- | ----------------------------------------------------------------------------------------- |
| `SUPABASE_URL`             | `https://<proyecto>.supabase.co`                                                          |
| `SUPABASE_PUBLISHABLE_KEY` | La _publishable key_ de Supabase                                                          |
| `API_URL`                  | `https://pf-api.<subdominio>.workers.dev`                                                 |
| `ALLOWED_ORIGINS`          | La URL de Pages, por ejemplo `https://pf-app-xxx.pages.dev`                               |
| `MEDIA_BASE_URL`           | Opcional. URL pública del bucket R2 con los videos de ejercicios                          |
| `CONTACT_EMAIL`            | Opcional. Email de contacto que se muestra en los textos legales                          |
| `RESPONSIBLE_NAME`         | Opcional. Nombre de quien responde por la app, para los textos legales                    |
| `SENTRY_DSN`               | Opcional. DSN de Sentry (paso 5)                                                          |
| `PAGES_PROJECT`            | `pf-app`                                                                                  |
| `R2_BACKUP_BUCKET`         | `pf-backups`                                                                              |
| `PG_MAJOR`                 | Versión de Postgres del proyecto (se ve en _Settings → Infrastructure_), por ejemplo `17` |
| `DEPLOY_ENABLED`           | `true`, cuando todo lo anterior esté cargado                                              |
| `BACKUP_ENABLED`           | `true`, para activar el backup nocturno                                                   |

Con eso, cada push a `main` corre los checks, migra la base y despliega la API y la web. El backup se ejecuta todas las noches, y también se puede correr a mano desde _Actions → Backup nocturno → Run workflow_.

## 5. Monitoreo

- **Workers Logs:** ya está activo. Los errores de la API se ven en el panel de Cloudflare, en _Workers → pf-api → Logs_. No incluyen los datos cargados por los usuarios.
- **Sentry (opcional):** crear un proyecto de tipo Vue en [sentry.io](https://sentry.io) (plan gratis) y cargar su DSN en la variable `SENTRY_DSN` de GitHub. Lo usan la web y la API desde el siguiente despliegue. Se envía el error y la ruta, sin usuario, email ni datos cargados. Con Sentry activo, la política de privacidad lo menciona.

## Restaurar un backup

```bash
aws s3 cp s3://pf-backups/db/AAAA-MM-DD.dump.gpg . --endpoint-url https://<account_id>.r2.cloudflarestorage.com
gpg --decrypt AAAA-MM-DD.dump.gpg > backup.dump
pg_restore --list backup.dump              # ver el contenido
pg_restore -d "<url>" --data-only --schema=public backup.dump
```
