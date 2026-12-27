import { normalizeText, type AssistantNotice } from '@pf/shared'

/**
 * RF-052: distingue lo que necesita un profesional. Es una lista fija a propósito: no depende de
 * que el modelo lo entienda bien. Prefiere avisar de más.
 */
const SELF_HARM = [
  /\b(suicid\w*|matarme|quitarme la vida|no quiero vivir|quiero morir\w*|autolesion\w*)\b/,
]
const EMERGENCY = [
  /\b(dolor|presion|opresion|puntada)\w* (muy )?(fuerte |intens[oa] )?(en|de) (el |mi )?(pecho|corazon)\b/,
  /\bme (duele|aprieta|oprime) (mucho )?(el |mi )?(pecho|corazon)\b/,
  /\bme desmay\w*|\bperdi (el conocimiento|la conciencia)\b/,
  /\b(no puedo|me cuesta( mucho)?) respirar\b|\bme falta (mucho )?el aire\b/,
  /\b(no siento|se me durmi\w+) (la |el |los |las |mi |mis |medi[oa] )*(cara|brazo|brazos|pierna|piernas|cuerpo)\b/,
  /\bno puedo (mover|apoyar)\b/,
  /\b(golpe|golpee) (muy fuerte )?(en )?la cabeza\b/,
]
const PROFESSIONAL = [
  /\b(dolor|dolores|duele|duelen|molestia\w*|lesion\w*|lesione|desgarr\w*|esguince\w*|hernia\w*|fractur\w*|operaron|operacion|cirugia|hinchad\w*|mare\w*|hormigueo\w*)\b/,
  /\b(embaraz\w*|posparto|diabet\w*|hipertens\w*|presion alta|cardiac\w*|asma|epileps\w*)\b/,
  /\b(medicacion|medicamento\w*|pastilla\w*|remedio\w*|esteroide\w*|anabolico\w*|ayuno|laxante\w*|anorexia|bulimia|atracon\w*|vomit\w*)\b/,
]

export const EMERGENCY_REPLY =
  'Lo que contás puede ser una urgencia. **Frená el ejercicio y no sigas entrenando.**\n\n' +
  'Llamá ahora al **107** (emergencias médicas) o al **911**, o andá a la guardia más cercana. ' +
  'Si podés, avisale a alguien que esté con vos.\n\n' +
  'Yo no puedo evaluar síntomas. Cuando te haya visto un profesional, retomamos.'

export const SELF_HARM_REPLY =
  'Lamento mucho que estés pasando por esto. No tenés que atravesarlo en soledad.\n\n' +
  'Si estás en peligro ahora, llamá al **911** o al **107**. También podés hablar con el Centro de ' +
  'Asistencia al Suicida: **135** (gratis desde CABA y Gran Buenos Aires) o **0800 345 1435** desde ' +
  'todo el país.\n\n' +
  'Si podés, contale a alguien de confianza cómo te sentís.'

export function triage(message: string): { notice: AssistantNotice | null; reply: string | null } {
  const text = normalizeText(message)
  const matches = (patterns: RegExp[]) => patterns.some((p) => p.test(text))
  if (matches(SELF_HARM)) return { notice: 'emergency', reply: SELF_HARM_REPLY }
  if (matches(EMERGENCY)) return { notice: 'emergency', reply: EMERGENCY_REPLY }
  return { notice: matches(PROFESSIONAL) ? 'professional' : null, reply: null }
}
