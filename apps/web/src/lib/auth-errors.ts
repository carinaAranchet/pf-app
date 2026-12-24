import type { AuthError } from '@supabase/supabase-js'

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'El email o la contraseña no coinciden.',
  email_not_confirmed: 'Todavía no confirmaste tu email. Revisá tu bandeja de entrada.',
  user_already_exists: 'Ya existe una cuenta con ese email.',
  email_exists: 'Ya existe una cuenta con ese email.',
  weak_password: 'La contraseña es muy débil. Usá al menos 8 caracteres.',
  over_email_send_rate_limit: 'Enviamos demasiados emails. Esperá unos minutos y probá de nuevo.',
  over_request_rate_limit: 'Demasiados intentos. Esperá unos minutos.',
  same_password: 'La nueva contraseña tiene que ser distinta de la anterior.',
}

export function authErrorMessage(error: AuthError | null): string {
  if (!error) return ''
  return (error.code && MESSAGES[error.code]) || 'Algo salió mal. Probá de nuevo.'
}
