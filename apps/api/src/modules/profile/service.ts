import type { Db, ProfileRow, RestrictionRow } from '@pf/db'
import type {
  CreateRestrictionInput,
  Equipment,
  MeResponse,
  Profile,
  Restriction,
  UpdateProfileInput,
} from '@pf/shared'
import { HTTPException } from 'hono/http-exception'
import type { AuthUser } from '../../middleware/auth'
import * as repo from './repo'

export function toProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    displayName: row.displayName,
    birthYear: row.birthYear,
    heightCm: row.heightCm,
    weightKg: row.weightKg,
    activityLevel: row.activityLevel,
    trainingGoal: row.trainingGoal,
    daysPerWeek: row.daysPerWeek,
    sessionMinutes: row.sessionMinutes,
    termsVersion: row.termsVersion,
    healthDataConsentAt: row.healthDataConsentAt,
    onboardingCompletedAt: row.onboardingCompletedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

export function toRestriction(row: RestrictionRow): Restriction {
  return {
    id: row.id,
    bodyZone: row.bodyZone,
    type: row.type,
    severity: row.severity,
    source: row.source,
    notes: row.notes,
    createdAt: row.createdAt,
  }
}

export async function getMe(db: Db, user: Pick<AuthUser, 'id' | 'email'>): Promise<MeResponse> {
  const profile = await repo.ensureProfile(db, user.id)
  const [equipment, restrictions] = await Promise.all([
    repo.listEquipment(db, user.id),
    repo.listRestrictions(db, user.id),
  ])
  return {
    user: { id: user.id, email: user.email },
    profile: toProfile(profile),
    equipment,
    restrictions: restrictions.map(toRestriction),
  }
}

export async function updateProfile(db: Db, userId: string, input: UpdateProfileInput) {
  await repo.ensureProfile(db, userId)
  return toProfile(await repo.updateProfile(db, userId, input))
}

export async function setEquipment(db: Db, userId: string, equipment: Equipment[]) {
  await repo.ensureProfile(db, userId)
  await repo.replaceEquipment(db, userId, equipment)
  return repo.listEquipment(db, userId)
}

export async function acceptTerms(db: Db, userId: string, version: string) {
  await repo.ensureProfile(db, userId)
  return toProfile(
    await repo.updateProfile(db, userId, {
      termsVersion: version,
      termsAcceptedAt: new Date().toISOString(),
    }),
  )
}

export async function completeOnboarding(db: Db, userId: string) {
  const profile = await repo.ensureProfile(db, userId)
  if (profile.onboardingCompletedAt) return toProfile(profile)
  return toProfile(
    await repo.updateProfile(db, userId, { onboardingCompletedAt: new Date().toISOString() }),
  )
}

export async function giveHealthConsent(db: Db, userId: string) {
  const profile = await repo.ensureProfile(db, userId)
  if (profile.healthDataConsentAt) return toProfile(profile)
  return toProfile(
    await repo.updateProfile(db, userId, { healthDataConsentAt: new Date().toISOString() }),
  )
}

export async function revokeHealthConsent(db: Db, userId: string) {
  await repo.ensureProfile(db, userId)
  return toProfile(await repo.revokeHealthConsent(db, userId))
}

/** Los datos de salud solo se guardan con consentimiento explícito. */
export async function assertHealthConsent(db: Db, userId: string) {
  const profile = await repo.ensureProfile(db, userId)
  if (!profile.healthDataConsentAt) {
    throw new HTTPException(403, {
      message: 'Para guardar datos de salud necesitamos tu consentimiento.',
    })
  }
}

const RESTRICTIONS_LIMIT = 50

export async function addRestriction(db: Db, userId: string, input: CreateRestrictionInput) {
  await assertHealthConsent(db, userId)
  if ((await repo.listRestrictions(db, userId)).length >= RESTRICTIONS_LIMIT) {
    throw new HTTPException(409, {
      message: `Podés tener hasta ${RESTRICTIONS_LIMIT} restricciones. Borrá alguna.`,
    })
  }
  return toRestriction(await repo.insertRestriction(db, userId, input))
}

export async function editRestriction(
  db: Db,
  userId: string,
  id: string,
  input: Partial<CreateRestrictionInput>,
) {
  await assertHealthConsent(db, userId)
  const row = await repo.updateRestriction(db, userId, id, input)
  if (!row) throw new HTTPException(404, { message: 'No encontramos esa restricción.' })
  return toRestriction(row)
}

export async function removeRestriction(db: Db, userId: string, id: string) {
  const deleted = await repo.deleteRestriction(db, userId, id)
  if (!deleted) throw new HTTPException(404, { message: 'No encontramos esa restricción.' })
}
