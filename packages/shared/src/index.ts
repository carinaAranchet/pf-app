import { z } from 'zod'

// Mensajes de validación en español para frontend y API.
z.config(z.locales.es())

export * from './restrictions'
export * from './catalog'
export * from './profile'
export * from './routines'
export * from './routine-templates'
export * from './training'
export * from './progress'
export * from './goals'
export * from './nutrition'
export * from './reminders'
export * from './assistant'
