# Pruebas con usuarios y lanzamiento

Guía para probar la app con 5 a 10 personas antes de abrirla a más gente.

## A quién invitar

- Mayores de 18 años, con niveles distintos: al menos dos que recién empiezan y dos que ya entrenan.
- Celulares variados: al menos dos iPhone y dos Android.
- Al menos una persona con una molestia o restricción física, sin dolor agudo ni tratamiento en curso.

## Antes de empezar

Contarle a cada persona que:

- Es una versión de prueba y puede tener errores.
- La app no reemplaza a un profesional de la salud. Si algo duele, hay que parar.
- Puede borrar su cuenta y sus datos cuando quiera, desde Perfil → Cuenta y privacidad.

## Primera sesión (30 minutos, acompañada)

Leer la tarea y mirar sin ayudar. Anotar dónde duda, qué toca primero y si lo logra.

| #   | Tarea                                                    | Se logró si…                                 |
| --- | -------------------------------------------------------- | -------------------------------------------- |
| 1   | Creá tu cuenta y completá tus datos                      | Llega a Inicio sin ayuda                     |
| 2   | Instalá la app en tu celular                             | La abre desde el ícono                       |
| 3   | Armá una rutina para esta semana                         | Queda una rutina activa                      |
| 4   | Buscá un ejercicio y contame cómo se hace                | Encuentra la técnica                         |
| 5   | Empezá un entrenamiento, registrá dos series y terminalo | Ve el resumen                                |
| 6   | Cambiá un ejercicio que no puedas hacer                  | Elige una alternativa                        |
| 7   | Pedile al asistente un cambio en tu rutina               | Entiende que tiene que confirmar o descartar |
| 8   | Poné un recordatorio y activá los avisos                 | Le llega el aviso                            |

Al terminar, preguntar:

1. ¿Qué fue lo más confuso?
2. ¿Qué esperabas encontrar y no estaba?
3. Del 1 al 5, ¿qué tan fácil fue? ¿Por qué?

## Dos semanas de uso real

Pedir al menos dos entrenamientos por semana, y uno en un lugar con mala señal. A la semana y al final, preguntar:

- ¿Se perdió o se duplicó alguna serie?
- ¿La pantalla quedó encendida durante el entrenamiento?
- ¿Los avisos llegaron a horario?
- ¿El asistente dijo algo incorrecto o que te pareció riesgoso? Pedir una captura.
- ¿La seguirías usando? ¿Qué falta para eso?

## Cómo ordenar lo que aparezca

1. **Se corrige antes de seguir:** pérdida de datos, un consejo riesgoso para la salud, no poder ingresar.
2. **Se corrige antes del lanzamiento:** una tarea que dos o más personas no completaron solas.
3. **Se anota para después:** preferencias y pedidos de funciones nuevas.

## Lista previa al lanzamiento

**Cuentas y servicios** (los pasos están en [`SETUP.md`](SETUP.md))

- [ ] SMTP propio en Supabase. Sin él, los emails de registro y de contraseña llegan con demora o no llegan.
- [ ] Backup nocturno activo (`BACKUP_ENABLED`) y una restauración probada.
- [ ] Regla de 30 días en el bucket `pf-backups`: la política de privacidad promete ese plazo.
- [ ] `CONTACT_EMAIL` y `RESPONSIBLE_NAME` cargados en GitHub.
- [ ] Sentry configurado (opcional).

**Comprobaciones en producción**

- [ ] Crear una cuenta de prueba, descargar sus datos y borrarla. Confirmar que ya no permite ingresar.
- [ ] Recibir un aviso en un iPhone y en un Android, con la app cerrada.
- [ ] Completar un entrenamiento sin conexión y ver que se sincroniza.

**Revisiones profesionales**

- [ ] Textos legales, por un abogado.
- [ ] Ejercicios, plantillas y restricciones, por un profesional del entrenamiento o kinesiólogo.
- [ ] Mensajes de urgencia y límites de los objetivos de peso, por un profesional de la salud.

**Capacidad del plan gratis**

- [ ] El asistente alcanza para unos 220 mensajes por día entre todos los usuarios. Con el límite de 20 por persona, 11 personas pueden agotarlo.
