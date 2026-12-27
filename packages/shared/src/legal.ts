import { z } from 'zod'

/**
 * Versión vigente de los términos y la política de privacidad (fecha del último cambio de fondo).
 * Al cambiarla, la app vuelve a pedir la aceptación a todos los usuarios.
 */
export const TERMS_VERSION = '2026-12-27'

export const acceptTermsSchema = z.object({ version: z.literal(TERMS_VERSION) })
