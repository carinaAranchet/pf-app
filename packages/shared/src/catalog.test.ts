import { describe, expect, it } from 'vitest'
import { computeConflicts, hasRequiredEquipment, normalizeText } from './catalog'

describe('computeConflicts', () => {
  it('toma la severidad más alta cuando hay varias restricciones iguales', () => {
    const conflicts = computeConflicts(
      [
        { bodyZone: 'lumbar', type: 'evitar_carga_axial', severity: 'leve' },
        { bodyZone: 'lumbar', type: 'evitar_carga_axial', severity: 'estricta' },
      ],
      [{ bodyZone: 'lumbar', type: 'evitar_carga_axial' }],
    )
    expect(conflicts).toEqual([
      { bodyZone: 'lumbar', type: 'evitar_carga_axial', severity: 'estricta' },
    ])
  })

  it('no devuelve nada si no hay coincidencias', () => {
    expect(
      computeConflicts(
        [{ bodyZone: 'rodilla', type: 'evitar_impacto', severity: 'moderada' }],
        [{ bodyZone: 'lumbar', type: 'evitar_carga_axial' }],
      ),
    ).toEqual([])
  })
})

describe('hasRequiredEquipment', () => {
  it('un ejercicio sin equipamiento siempre se puede hacer', () => {
    expect(hasRequiredEquipment([], [])).toBe(true)
  })
  it('exige todo el equipamiento', () => {
    expect(hasRequiredEquipment(['barra', 'banco'], ['barra'])).toBe(false)
    expect(hasRequiredEquipment(['barra', 'banco'], ['banco', 'barra', 'banda'])).toBe(true)
  })
})

describe('normalizeText', () => {
  it('quita tildes y pasa a minúsculas', () => {
    expect(normalizeText('  Elevación de Talones ')).toBe('elevacion de talones')
  })
})
