import { eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import { stalePlacements } from '#shared/utils/placements'
import { db } from '../db'
import { productPlace } from '../db/schema'

export const productPlaceSetSchema = z.object({
  productId: z.number().int().positive(),
  shelfId: z.number().int().positive(),
  side: z.enum(['top', 'bottom', 'left', 'right']),
  part: z.number().int().min(1),
})

export type ProductPlaceSetInput = z.infer<typeof productPlaceSetSchema>

export interface PruneResult {
  removedPlaces: number
}

export async function pruneStalePlaces(storeId: number): Promise<PruneResult> {
  const loaded = await loadFloorPlan(storeId)
  if (!loaded) return { removedPlaces: 0 }

  const staleRows = stalePlacements(loaded.plan, loaded.plan.places)
  if (staleRows.length > 0) {
    await db.delete(productPlace).where(inArray(productPlace.id, staleRows.map(row => row.id)))
  }

  return { removedPlaces: staleRows.length }
}

export async function placeCountForShelf(shelfId: number): Promise<number> {
  const rows = await db.select({ id: productPlace.id }).from(productPlace).where(eq(productPlace.shelfId, shelfId))
  return rows.length
}
