import type { Db } from '@pf/db'
import type { MeResponse } from '@pf/shared'
import type { AuthUser } from '../../middleware/auth'
import { ensureProfile } from './repo'

export async function getMe(db: Db, user: AuthUser): Promise<MeResponse> {
  const profile = await ensureProfile(db, user.id)
  return { user, profile }
}
