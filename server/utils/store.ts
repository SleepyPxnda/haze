import { eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import { fitsInGrid, pointFitsInGrid } from '#shared/utils/floorPlan'
import type { Side } from '#shared/utils/floorPlan'
import { normalizeName } from '#shared/utils/names'
import { db } from '../db'
import { category, override, placement, product, shelf, shelfSide, store, wall } from '../db/schema'

export const storeSchema = z.object({
  name: z.string().trim().min(1).transform(normalizeName),
})

export type StoreInput = z.infer<typeof storeSchema>

export const storePlanSchema = z.object({
  name: z.string().trim().min(1).transform(normalizeName).optional(),
  columns: z.number().int().min(5).max(100).optional(),
  rows: z.number().int().min(5).max(100).optional(),
  entrance: z.object({ x: z.number().int().min(0), y: z.number().int().min(0) }).nullable().optional(),
  checkout: z.object({ x: z.number().int().min(0), y: z.number().int().min(0) }).nullable().optional(),
})

export type StorePlanInput = z.infer<typeof storePlanSchema>

export interface StoreFloorPlan {
  columns: number
  rows: number
  entrance: { x: number, y: number } | null
  checkout: { x: number, y: number } | null
  shelves: { id: number, name: string, x: number, y: number, width: number, height: number, sides: Partial<Record<Side, number>> }[]
  walls: { id: number, x: number, y: number, width: number, height: number }[]
  placements: { id: number, categoryId: number, categoryName: string, shelfId: number, side: Side, part: number }[]
  overrides: { id: number, productId: number, productName: string, shelfId: number, side: Side, part: number }[]
}

export async function loadFloorPlan(storeId: number): Promise<{ store: typeof store.$inferSelect, plan: StoreFloorPlan } | null> {
  const [storeRow] = await db.select().from(store).where(eq(store.id, storeId))
  if (!storeRow) return null

  const shelfRows = await db.select().from(shelf).where(eq(shelf.storeId, storeId))
  const sideRows = shelfRows.length > 0
    ? await db.select().from(shelfSide).where(inArray(shelfSide.shelfId, shelfRows.map(row => row.id)))
    : []
  const wallRows = await db.select().from(wall).where(eq(wall.storeId, storeId))
  const placementRows = await db
    .select({
      id: placement.id,
      categoryId: placement.categoryId,
      categoryName: category.name,
      shelfId: placement.shelfId,
      side: placement.side,
      part: placement.part,
    })
    .from(placement)
    .innerJoin(category, eq(category.id, placement.categoryId))
    .where(eq(placement.storeId, storeId))
  const overrideRows = await db
    .select({
      id: override.id,
      productId: override.productId,
      productName: product.name,
      shelfId: override.shelfId,
      side: override.side,
      part: override.part,
    })
    .from(override)
    .innerJoin(product, eq(product.id, override.productId))
    .where(eq(override.storeId, storeId))

  const shelves = shelfRows.map(row => ({
    id: row.id,
    name: row.name,
    x: row.x,
    y: row.y,
    width: row.width,
    height: row.height,
    sides: Object.fromEntries(
      sideRows.filter(side => side.shelfId === row.id).map(side => [side.side, side.parts]),
    ) as Partial<Record<Side, number>>,
  }))

  const walls = wallRows.map(row => ({
    id: row.id,
    x: row.x,
    y: row.y,
    width: row.width,
    height: row.height,
  }))

  return {
    store: storeRow,
    plan: {
      columns: storeRow.columns,
      rows: storeRow.rows,
      entrance: storeRow.entranceX !== null && storeRow.entranceY !== null ? { x: storeRow.entranceX, y: storeRow.entranceY } : null,
      checkout: storeRow.checkoutX !== null && storeRow.checkoutY !== null ? { x: storeRow.checkoutX, y: storeRow.checkoutY } : null,
      shelves,
      walls,
      placements: placementRows,
      overrides: overrideRows,
    },
  }
}

export interface GridResizeResult {
  removedShelves: number
  removedWalls: number
  removedPlacements: number
  removedExceptions: number
}

export async function applyGridResize(storeId: number, columns: number, rows: number): Promise<GridResizeResult> {
  const loaded = await loadFloorPlan(storeId)
  if (!loaded) {
    throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
  }

  const staleShelfIds = loaded.plan.shelves.filter(shelf => !fitsInGrid(shelf, columns, rows)).map(shelf => shelf.id)
  const staleWallIds = loaded.plan.walls.filter(wall => !fitsInGrid(wall, columns, rows)).map(wall => wall.id)

  if (staleShelfIds.length > 0) {
    await db.delete(shelf).where(inArray(shelf.id, staleShelfIds))
  }
  if (staleWallIds.length > 0) {
    await db.delete(wall).where(inArray(wall.id, staleWallIds))
  }

  const entranceOut = loaded.plan.entrance !== null && !pointFitsInGrid(loaded.plan.entrance, columns, rows)
  const checkoutOut = loaded.plan.checkout !== null && !pointFitsInGrid(loaded.plan.checkout, columns, rows)

  await db.update(store).set({
    columns,
    rows,
    ...(entranceOut ? { entranceX: null, entranceY: null } : {}),
    ...(checkoutOut ? { checkoutX: null, checkoutY: null } : {}),
  }).where(eq(store.id, storeId))

  const { removedPlacements, removedExceptions } = await pruneStalePlacements(storeId)

  return { removedShelves: staleShelfIds.length, removedWalls: staleWallIds.length, removedPlacements, removedExceptions }
}
