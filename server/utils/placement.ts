import { eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import { stalePlacements } from '#shared/utils/placements'
import { db } from '../db'
import { override, placement } from '../db/schema'

export const placementCreateSchema = z.object({
  storeId: z.number().int().positive(),
  categoryId: z.number().int().positive(),
  shelfId: z.number().int().positive(),
  side: z.enum(['top', 'bottom', 'left', 'right']),
  part: z.number().int().min(1),
})

export type PlacementCreateInput = z.infer<typeof placementCreateSchema>

export interface PruneResult {
  removedPlacements: number
  removedExceptions: number
}

export async function pruneStalePlacements(storeId: number): Promise<PruneResult> {
  const loaded = await loadFloorPlan(storeId)
  if (!loaded) return { removedPlacements: 0, removedExceptions: 0 }

  const stalePlacementRows = stalePlacements(loaded.plan, loaded.plan.placements)
  const staleOverrideRows = stalePlacements(loaded.plan, loaded.plan.overrides)

  if (stalePlacementRows.length > 0) {
    await db.delete(placement).where(inArray(placement.id, stalePlacementRows.map(row => row.id)))
  }
  if (staleOverrideRows.length > 0) {
    await db.delete(override).where(inArray(override.id, staleOverrideRows.map(row => row.id)))
  }

  return { removedPlacements: stalePlacementRows.length, removedExceptions: staleOverrideRows.length }
}

export async function placementCountForShelf(shelfId: number): Promise<number> {
  const rows = await db.select({ id: placement.id }).from(placement).where(eq(placement.shelfId, shelfId))
  return rows.length
}

export async function overrideCountForShelf(shelfId: number): Promise<number> {
  const rows = await db.select({ id: override.id }).from(override).where(eq(override.shelfId, shelfId))
  return rows.length
}
