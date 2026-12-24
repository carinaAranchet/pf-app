import { describe, expect, it } from 'vitest'
import { findConflicts } from './restrictions'

describe('findConflicts', () => {
  it('detecta una contraindicación que coincide en zona y tipo', () => {
    const conflicts = findConflicts(
      [{ bodyZone: 'lumbar', type: 'evitar_carga_axial' }],
      [
        { bodyZone: 'lumbar', type: 'evitar_carga_axial' },
        { bodyZone: 'rodilla', type: 'evitar_impacto' },
      ],
    )
    expect(conflicts).toEqual([{ bodyZone: 'lumbar', type: 'evitar_carga_axial' }])
  })

  it('no marca conflicto si solo coincide la zona', () => {
    expect(
      findConflicts(
        [{ bodyZone: 'lumbar', type: 'evitar_flexion' }],
        [{ bodyZone: 'lumbar', type: 'evitar_carga_axial' }],
      ),
    ).toEqual([])
  })
})
