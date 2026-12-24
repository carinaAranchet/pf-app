import { profiles, type Db, type ProfileRow } from '@pf/db'
import { eq } from 'drizzle-orm'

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
  return created ?? (await findProfile(db, userId))!
}
