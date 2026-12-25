import type { Db } from '@pf/db'
import { addDays, type SaveMeasurementInput, type TrainedExercise } from '@pf/shared'
import { HTTPException } from 'hono/http-exception'
import { toIso } from '../../lib/dates'
import { assertHealthConsent } from '../profile/service'
import * as repo from './repo'

const MEASUREMENTS_LIMIT = 200

export async function listTrainedExercises(db: Db, userId: string): Promise<TrainedExercise[]> {
  const rows = await repo.listTrainedExercises(db, userId)
  return rows.map((r) => ({ ...r, lastDate: toIso(r.lastDate) }))
}

export const listMeasurements = (db: Db, userId: string) =>
  repo.listMeasurements(db, userId, MEASUREMENTS_LIMIT)

export async function saveMeasurement(
  db: Db,
  userId: string,
  date: string,
  input: SaveMeasurementInput,
) {
  await assertHealthConsent(db, userId)
  // Un día de margen: en algunos husos horarios ya es mañana.
  if (date > addDays(new Date().toISOString().slice(0, 10), 1)) {
    throw new HTTPException(400, { message: 'La fecha no puede ser futura.' })
  }
  await repo.saveMeasurement(db, userId, date, input)
}

export async function deleteMeasurement(db: Db, userId: string, date: string) {
  if (!(await repo.deleteMeasurement(db, userId, date))) {
    throw new HTTPException(404, { message: 'No encontramos esas medidas.' })
  }
}
