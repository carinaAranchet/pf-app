# Seguridad

Revisión de diciembre de 2026: código, base, dependencias, CI y sitio publicado. No reemplaza una auditoría externa.

## Qué protege la app

- **Datos separados por usuario:** cada consulta filtra por el usuario del token. Se probaron 28 accesos con identificadores de otra persona: todos rechazados.
- **Base cerrada:** RLS en todas las tablas y sin políticas. Con la clave pública de Supabase no se lee ningún dato.
- **Sesiones:** la API solo acepta tokens firmados por Supabase con clave asimétrica, vigentes y de este proyecto.
- **Web:** sin HTML armado con datos de usuarios, y con una política de contenido (CSP) que bloquea scripts externos.
- **Avisos push:** solo se envían a los servicios de los navegadores, para que nadie use el servidor para llamar a otras direcciones.
- **Asistente:** no ejecuta cambios. Propone, y la API vuelve a validar al confirmar.
- **Errores:** se registran sin los datos cargados.

## Límites por usuario

| Qué                      | Tope                                    |
| ------------------------ | --------------------------------------- |
| Pedidos                  | 120 por minuto (aproximado, por región) |
| Tamaño de un pedido      | 512 KB                                  |
| Mensajes al asistente    | 20 por día                              |
| Entrenamientos guardados | 50 por día, con hasta 500 series        |
| Versiones de rutinas     | 100 por día                             |
| Restricciones            | 50                                      |
| Dispositivos con avisos  | 10 (quedan los más nuevos)              |

Borrar la cuenta exige haber ingresado con la contraseña en los últimos 10 minutos.

## Riesgos conocidos

- Con muchas cuentas falsas se puede agotar la cuota diaria del asistente o los pedidos del plan gratis. La app dejaría de responder hasta el día siguiente, sin exponer datos. Un CAPTCHA en el registro lo dificulta.
- Al cambiar la contraseña, una sesión robada puede seguir activa hasta una hora.
- `pnpm audit` informa 5 avisos moderados en herramientas de desarrollo. Ninguno llega a producción.

## Para configurar en los paneles

- [ ] **Cloudflare:** activar R2 y crear `pf-backups`. En diciembre de 2026 no estaba activado, y sin él no hay backups.
- [ ] **GitHub, Cloudflare y Supabase:** verificación en dos pasos.
- [ ] **GitHub:** proteger `main` (sin force push) y activar _secret scanning_ con _push protection_. El repositorio es público.
- [ ] **Supabase → Auth:** contraseña mínima de 8 caracteres. La app lo exige, pero la regla que vale es la de Supabase.
- [ ] **Supabase → Auth:** activar _Secure password change_.
- [ ] **Supabase → Data API:** desactivarla. La app no la usa.

## Cómo repetir la revisión

`pnpm audit` y `pnpm test` cubren lo básico. Al agregar una tabla: RLS, filtro por usuario en cada consulta y un tope de filas.
