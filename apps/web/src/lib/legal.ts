import { TERMS_VERSION } from '@pf/shared'
import { formatDay } from './format'

export const CONTACT_EMAIL: string = import.meta.env.VITE_CONTACT_EMAIL ?? ''
const RESPONSIBLE: string = import.meta.env.VITE_RESPONSIBLE_NAME ?? ''
const USES_SENTRY = !!import.meta.env.VITE_SENTRY_DSN

export interface LegalSection {
  title: string
  text?: string[]
  list?: string[]
}
export interface LegalDocument {
  title: string
  intro: string
  sections: LegalSection[]
}

export const TERMS_DATE = formatDay(TERMS_VERSION, {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

const contact: LegalSection[] =
  CONTACT_EMAIL || RESPONSIBLE
    ? [
        {
          title: 'Contacto',
          text: [
            [
              RESPONSIBLE && `El responsable de PF es ${RESPONSIBLE}.`,
              CONTACT_EMAIL && `Escribinos a ${CONTACT_EMAIL}.`,
            ]
              .filter(Boolean)
              .join(' '),
          ],
        },
      ]
    : []

/*
 * Textos legales. Describen lo que la app hace: si cambia qué datos se guardan o quién los procesa,
 * hay que actualizarlos junto con TERMS_VERSION (@pf/shared) para volver a pedir la aceptación.
 */
export const TERMS: LegalDocument = {
  title: 'Términos de uso',
  intro: 'Las reglas para usar PF, en pocas palabras.',
  sections: [
    {
      title: 'Qué es PF',
      text: [
        'PF te ayuda a planificar y registrar tus entrenamientos, objetivos y comidas. Está en etapa de prueba: puede cambiar, tener errores o dejar de estar disponible.',
      ],
    },
    {
      title: 'No reemplaza a un profesional',
      text: [
        'PF no es un servicio médico, nutricional ni de rehabilitación. La información, los avisos de restricciones y las respuestas del asistente son orientativos y pueden tener errores.',
      ],
      list: [
        'Consultá con un profesional de la salud antes de empezar si tenés una enfermedad, una lesión o dolor, si estás embarazada o si hace mucho que no te movés.',
        'Frená si sentís dolor fuerte, mareos, falta de aire o dolor en el pecho.',
        'Ante una emergencia, llamá al 107 o al 911. PF no pide ayuda por vos.',
        'Si un profesional te indicó otra cosa, seguí su indicación.',
      ],
    },
    {
      title: 'Quién puede usarla',
      text: ['Tenés que tener 18 años o más. La cuenta es personal: cuidá tu contraseña.'],
    },
    {
      title: 'El asistente',
      text: [
        'El asistente usa inteligencia artificial y puede equivocarse. No cambia nada sin que lo confirmes. Tiene un límite de mensajes por día.',
      ],
    },
    {
      title: 'Uso correcto',
      text: [
        'No uses PF para algo ilegal, para dañar a otros ni para intentar acceder a datos ajenos o afectar el servicio.',
      ],
    },
    {
      title: 'Tu cuenta',
      text: [
        'Podés descargar tus datos o borrar la cuenta cuando quieras desde Perfil → Cuenta y privacidad.',
      ],
    },
    {
      title: 'Cambios',
      text: ['Si cambiamos algo importante, te vamos a pedir que lo aceptes de nuevo.'],
    },
    ...contact,
  ],
}

export const PRIVACY: LegalDocument = {
  title: 'Política de privacidad',
  intro: 'Qué datos guardamos, para qué y cómo borrarlos.',
  sections: [
    {
      title: 'Qué guardamos',
      list: [
        'Tu email y tu contraseña, que se guarda cifrada y no podemos ver.',
        'Lo que completás en tu perfil: nombre, año de nacimiento, altura, objetivo, disponibilidad y equipamiento.',
        'Tus rutinas, entrenamientos, objetivos, comidas, agua y recordatorios.',
        'Tus conversaciones con el asistente.',
        'Si activás los avisos, la dirección técnica que le asigna tu navegador a cada dispositivo.',
      ],
    },
    {
      title: 'Datos de salud',
      text: [
        'Las lesiones, las restricciones, el dolor, el peso y las medidas son datos sensibles. No es obligatorio darlos: los guardamos solo si nos das tu consentimiento aparte. Podés retirarlo en Perfil → Lesiones y restricciones, y se borran.',
      ],
    },
    {
      title: 'Para qué los usamos',
      text: [
        'Solo para que la app funcione: adaptar los ejercicios, mostrarte tu evolución y enviarte los avisos que pediste. No los vendemos, no mostramos publicidad y no te seguimos en otros sitios.',
      ],
    },
    {
      title: 'Quién los procesa',
      text: ['Usamos servicios de otras empresas, con servidores que pueden estar fuera del país:'],
      list: [
        'Supabase: guarda las cuentas y la base de datos.',
        'Cloudflare: aloja la app y ejecuta el modelo del asistente.',
        'Un servicio de email: envía la confirmación de la cuenta y la recuperación de contraseña.',
        'Google, Apple, Microsoft o Mozilla, según tu navegador: entregan los avisos, que viajan cifrados.',
        ...(USES_SENTRY
          ? [
              'Sentry: recibe los errores técnicos de la app, sin tu nombre, tu email ni tus registros.',
            ]
          : []),
      ],
    },
    {
      title: 'Qué recibe el asistente',
      text: [
        'Tu objetivo, nivel de actividad, equipamiento, restricciones, rutina, entrenamientos y objetivos, además de lo que escribís en el chat. No le enviamos tu nombre, tu email, tu peso ni tus medidas. Según Cloudflare, ese contenido no se usa para entrenar modelos.',
      ],
    },
    {
      title: 'En tu dispositivo',
      text: [
        'La app guarda en tu navegador la sesión, tus preferencias y una copia de tus datos para funcionar sin conexión. Se borran al cerrar sesión, salvo los entrenamientos que todavía no se pudieron enviar. No usamos cookies de seguimiento.',
      ],
    },
    {
      title: 'Cuánto tiempo',
      text: [
        'Guardamos tus datos mientras tengas la cuenta. Al borrarla se eliminan en el momento, y las copias de seguridad cifradas que los incluyan se borran dentro de los 30 días.',
      ],
    },
    {
      title: 'Tus derechos',
      text: [
        'Podés ver y corregir tus datos en la app, descargarlos y borrar la cuenta desde Perfil → Cuenta y privacidad.',
        'La Agencia de Acceso a la Información Pública, en su carácter de Órgano de Control de la Ley N.º 25.326, tiene la atribución de atender las denuncias y reclamos que interpongan quienes resulten afectados en sus derechos por incumplimiento de las normas vigentes en materia de protección de datos personales.',
      ],
    },
    ...contact,
  ],
}
