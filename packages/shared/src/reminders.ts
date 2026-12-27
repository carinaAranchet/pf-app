import { z } from 'zod'
import { addDays } from './progress'

export const REMINDER_TYPES = ['entrenamiento', 'movilidad', 'agua', 'comida', 'otro'] as const
export type ReminderType = (typeof REMINDER_TYPES)[number]
export const REMINDER_TYPE_LABELS: Record<ReminderType, string> = {
  entrenamiento: 'Entrenar',
  movilidad: 'Movilidad',
  agua: 'Tomar agua',
  comida: 'Anotar comidas',
  otro: 'Otro',
}
/** Qué se notifica y a dónde lleva. */
export const REMINDER_MESSAGES: Record<ReminderType, { body: string; url: string }> = {
  entrenamiento: { body: 'Es hora de entrenar. Tu próximo día te está esperando.', url: '/' },
  movilidad: { body: 'Unos minutos de movilidad te vienen bien.', url: '/ejercicios' },
  agua: { body: '¿Tomaste agua? Anotala con un toque.', url: '/comidas' },
  comida: { body: 'Anotá qué comiste, sin vueltas.', url: '/comidas' },
  otro: { body: 'Tenés un recordatorio.', url: '/recordatorios' },
}

/** 1 = lunes … 7 = domingo. */
export const WEEKDAYS = [
  { value: 1, short: 'L', label: 'Lunes' },
  { value: 2, short: 'M', label: 'Martes' },
  { value: 3, short: 'X', label: 'Miércoles' },
  { value: 4, short: 'J', label: 'Jueves' },
  { value: 5, short: 'V', label: 'Viernes' },
  { value: 6, short: 'S', label: 'Sábado' },
  { value: 7, short: 'D', label: 'Domingo' },
] as const

export const REMINDER_LIMITS = { count: 20, title: 60 } as const
export const DEFAULT_TIME_ZONE = 'America/Argentina/Buenos_Aires'

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora inválida.')

export const reminderInputSchema = z.object({
  type: z.enum(REMINDER_TYPES),
  title: z.string().trim().min(1, 'Ponele un nombre.').max(REMINDER_LIMITS.title),
  time,
  days: z
    .array(z.number().int().min(1).max(7))
    .min(1, 'Elegí al menos un día.')
    .max(7)
    .transform((days) => [...new Set(days)].sort()),
  enabled: z.boolean(),
})
export type ReminderInput = z.infer<typeof reminderInputSchema>
export interface Reminder extends ReminderInput {
  id: string
}

const isTimeZone = (timeZone: string) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone })
    return true
  } catch {
    return false
  }
}

/** Zona horaria, horario de silencio y descanso (RF-088, RF-089). */
export const reminderSettingsSchema = z
  .object({
    timeZone: z.string().max(64).refine(isTimeZone, 'Zona horaria inválida.'),
    quietStart: time.nullable(),
    quietEnd: time.nullable(),
    /** Último día sin avisos, inclusive. */
    pausedUntil: z.iso.date().nullable(),
  })
  .refine(
    (s) =>
      (s.quietStart === null) === (s.quietEnd === null) &&
      (!s.quietStart || s.quietStart !== s.quietEnd),
    'Elegí desde y hasta qué hora.',
  )
export type ReminderSettings = z.infer<typeof reminderSettingsSchema>

export interface RemindersResponse {
  reminders: Reminder[]
  settings: ReminderSettings
  /** Clave para suscribirse a los avisos push, o null si el servidor no los tiene configurados. */
  pushKey: string | null
}

export interface AppNotification {
  id: string
  title: string
  body: string
  url: string
  createdAt: string
  readAt: string | null
}

export const pushSubscriptionSchema = z.object({
  endpoint: z.url().max(1000),
  keys: z.object({
    p256dh: z.string().regex(/^[\w-]{87}=?$/),
    auth: z.string().regex(/^[\w-]{22}(==)?$/),
  }),
})
/** 'gone': el dispositivo ya no está registrado. 'error': el servicio de avisos lo rechazó. */
export type PushTestResult = 'ok' | 'gone' | 'error'
export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>

/** El período puede cruzar la medianoche: de 22:00 a 08:00. */
export function isQuiet(at: string, start: string | null, end: string | null): boolean {
  if (!start || !end) return false
  return start < end ? at >= start && at < end : at >= start || at < end
}

/** Día y hora de reloj en una zona horaria. */
export function localTime(at: Date, timeZone: string): { day: string; time: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  )
  return { day: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` }
}

/** Momento exacto de una hora de reloj, contemplando los cambios de horario. */
export function zonedTime(day: string, at: string, timeZone: string): Date {
  const wall = Date.parse(`${day}T${at}:00Z`)
  let utc = wall
  // La segunda vuelta corrige si el cambio de horario cae entre la estimación y el resultado.
  for (let i = 0; i < 2; i++) {
    const local = localTime(new Date(utc), timeZone)
    utc += wall - Date.parse(`${local.day}T${local.time}:00Z`)
  }
  return new Date(utc)
}

/** Próxima vez que corresponde avisar, después de `after`. */
export function nextOccurrence(
  { days, time: at }: Pick<ReminderInput, 'days' | 'time'>,
  timeZone: string,
  after: Date,
): Date {
  const today = localTime(after, timeZone).day
  for (let i = 0; i <= 7; i++) {
    const day = addDays(today, i)
    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay() || 7
    if (!days.includes(weekday)) continue
    const next = zonedTime(day, at, timeZone)
    if (next > after) return next
  }
  throw new Error('Recordatorio sin días')
}

/** "Todos los días", "Lun a vie" o "Lun, mié". */
export function formatDays(days: readonly number[]): string {
  const key = [...days].sort().join('')
  if (key === '1234567') return 'Todos los días'
  if (key === '12345') return 'Lunes a viernes'
  if (key === '67') return 'Fines de semana'
  return WEEKDAYS.filter((d) => days.includes(d.value))
    .map((d, i) => (i ? d.label.toLowerCase() : d.label))
    .join(', ')
}
