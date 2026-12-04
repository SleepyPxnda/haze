import { eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import { stalePlacements } from '#shared/utils/placements'
import { db } from '../db'
import { placement } from '../db/schema'

export const placementCreateSchema = z.object({
  storeId: z.number().int().positive(),
  categoryId: z.number().int().positive(),
  shelfId: z.number().int().positive(),
  side: z.enum(['top', 'bottom', 'left', 'right']),
  part: z.number().int().min(1),
})

export type PlacementCreateInput = z.infer<typeof placementCreateSchema>

export async function pruneStalePlacements(storeId: number): Promise<number> {
  const loaded = await loadFloorPlan(storeId)
  if (!loaded) return 0

  const stale = stalePlacements(loaded.plan, loaded.plan.placements)
  if (stale.length === 0) return 0

  await db.delete(placement).where(inArray(placement.id, stale.map(row => row.id)))
  return stale.length
}

export async function placementCountForShelf(shelfId: number): Promise<number> {
  const rows = await db.select({ id: placement.id }).from(placement).where(eq(placement.shelfId, shelfId))
  return rows.length
}
