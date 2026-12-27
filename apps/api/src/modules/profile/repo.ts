import {
  aiConversations,
  bodyMeasurements,
  goals,
  profiles,
  sessionExercises,
  userEquipment,
  userRestrictions,
  workoutSessions,
  type Db,
  type ProfileRow,
  type RestrictionRow,
} from '@pf/db'
import type { CreateRestrictionInput, Equipment, UpdateProfileInput } from '@pf/shared'
import { and, asc, eq, inArray } from 'drizzle-orm'
import { HTTPException } from 'hono/http-exception'

const FOREIGN_KEY_VIOLATION = '23503'

export async function findProfile(db: Db, userId: string): Promise<ProfileRow | undefined> {
  const [row] = await db.select().from(profiles).where(eq(profiles.id, userId)).limit(1)
  return row
}

/** Crea el perfil si no existe (respaldo del trigger on_auth_user_created). */
export async function ensureProfile(db: Db, userId: string): Promise<ProfileRow> {
  const existing = await findProfile(db, userId)
  if (existing) return existing
  const [created] = await db
    .insert(profiles)
    .values({ id: userId })
    .onConflictDoNothing()
    .returning()
    .catch((e: Error) => {
      // El token sigue vigente un rato en otros dispositivos después de borrar la cuenta.
      if ((e.cause as { code?: string } | undefined)?.code === FOREIGN_KEY_VIOLATION) {
        throw new HTTPException(401, { message: 'Esta cuenta ya no existe.' })
      }
      throw e
    })
  return created ?? (await findProfile(db, userId))!
}

export async function updateProfile(
  db: Db,
  userId: string,
  input: UpdateProfileInput & {
    termsVersion?: string
    termsAcceptedAt?: string
    healthDataConsentAt?: string | null
    onboardingCompletedAt?: string | null
  },
): Promise<ProfileRow> {
  const [row] = await db.update(profiles).set(input).where(eq(profiles.id, userId)).returning()
  return row!
}

export async function listEquipment(db: Db, userId: string): Promise<Equipment[]> {
  const rows = await db
    .select({ equipment: userEquipment.equipment })
    .from(userEquipment)
    .where(eq(userEquipment.userId, userId))
  return rows.map((r) => r.equipment)
}

export async function replaceEquipment(db: Db, userId: string, equipment: Equipment[]) {
  await db.transaction(async (tx) => {
    await tx.delete(userEquipment).where(eq(userEquipment.userId, userId))
    if (equipment.length > 0) {
      await tx
        .insert(userEquipment)
        .values([...new Set(equipment)].map((e) => ({ userId, equipment: e })))
    }
  })
}

export async function listRestrictions(db: Db, userId: string): Promise<RestrictionRow[]> {
  return db
    .select()
    .from(userRestrictions)
    .where(eq(userRestrictions.userId, userId))
    .orderBy(asc(userRestrictions.createdAt))
}

export async function insertRestriction(
  db: Db,
  userId: string,
  input: CreateRestrictionInput,
): Promise<RestrictionRow> {
  const [row] = await db
    .insert(userRestrictions)
    .values({ ...input, notes: input.notes ?? null, userId })
    .returning()
  return row!
}

export async function updateRestriction(
  db: Db,
  userId: string,
  id: string,
  input: Partial<CreateRestrictionInput>,
): Promise<RestrictionRow | undefined> {
  const [row] = await db
    .update(userRestrictions)
    .set(input)
    .where(and(eq(userRestrictions.id, id), eq(userRestrictions.userId, userId)))
    .returning()
  return row
}

export async function deleteRestriction(db: Db, userId: string, id: string): Promise<boolean> {
  const rows = await db
    .delete(userRestrictions)
    .where(and(eq(userRestrictions.id, id), eq(userRestrictions.userId, userId)))
    .returning({ id: userRestrictions.id })
  return rows.length > 0
}

/** Revocar el consentimiento borra todos los datos de salud (RN-010). */
export async function revokeHealthConsent(db: Db, userId: string): Promise<ProfileRow> {
  return db.transaction(async (tx) => {
    await tx.delete(userRestrictions).where(eq(userRestrictions.userId, userId))
    // Las conversaciones pueden mencionar lesiones o dolor.
    await tx.delete(aiConversations).where(eq(aiConversations.userId, userId))
    await tx.delete(bodyMeasurements).where(eq(bodyMeasurements.userId, userId))
    await tx.delete(goals).where(and(eq(goals.userId, userId), eq(goals.metric, 'measurement')))
    await tx
      .update(sessionExercises)
      .set({ pain: null, painZone: null })
      .where(
        inArray(
          sessionExercises.sessionId,
          tx
            .select({ id: workoutSessions.id })
            .from(workoutSessions)
            .where(eq(workoutSessions.userId, userId)),
        ),
      )
    const [row] = await tx
      .update(profiles)
      .set({ healthDataConsentAt: null, weightKg: null })
      .where(eq(profiles.id, userId))
      .returning()
    return row!
  })
}
