import { and, eq, inArray, ne } from 'drizzle-orm'
import { z } from 'zod'
import { fitsInGrid, pointFitsInGrid, sectionKey, sections, snapshotFloorPlan } from '#shared/utils/floorPlan'
import type { Side } from '#shared/utils/floorPlan'
import { db } from '../db'
import { category, override, placement, product, productUnavailable, shelf, shelfSide, store, wall } from '../db/schema'

const sideEnum = z.enum(['top', 'bottom', 'left', 'right'])
const rowId = z.number().int().refine(value => value !== 0)

export const planSnapshotSchema = z.object({
  columns: z.number().int().min(5).max(100),
  rows: z.number().int().min(5).max(100),
  entrance: z.object({ x: z.number().int().min(0), y: z.number().int().min(0) }).nullable(),
  checkout: z.object({ x: z.number().int().min(0), y: z.number().int().min(0) }).nullable(),
  shelves: z.array(z.object({
    id: rowId,
    name: z.string().min(1),
    x: z.number().int().min(0),
    y: z.number().int().min(0),
    width: z.number().int().min(1),
    height: z.number().int().min(1),
  })),
  shelfSides: z.array(z.object({
    id: rowId,
    shelfId: rowId,
    side: sideEnum,
    parts: z.number().int().min(1).max(4),
  })),
  walls: z.array(z.object({
    id: rowId,
    x: z.number().int().min(0),
    y: z.number().int().min(0),
    width: z.number().int().min(1),
    height: z.number().int().min(1),
  })),
  placements: z.array(z.object({
    id: z.number().int().positive(),
    categoryId: z.number().int().positive(),
    shelfId: z.number().int().positive(),
    side: sideEnum,
    part: z.number().int().min(1),
  })),
  overrides: z.array(z.object({
    id: z.number().int().positive(),
    productId: z.number().int().positive(),
    shelfId: z.number().int().positive(),
    side: sideEnum,
    part: z.number().int().min(1),
  })),
})

export type PlanSnapshot = z.infer<typeof planSnapshotSchema>

function hasDuplicates(values: (number | string)[]): boolean {
  return new Set(values).size !== values.length
}

function isStoredId(id: number): boolean {
  return id > 0
}

async function idsOfOtherStores(storeId: number, snapshot: PlanSnapshot): Promise<boolean> {
  const shelfIds = snapshot.shelves.map(row => row.id).filter(isStoredId)
  const wallIds = snapshot.walls.map(row => row.id).filter(isStoredId)
  const placementIds = snapshot.placements.map(row => row.id)
  const overrideIds = snapshot.overrides.map(row => row.id)
  const sideIds = snapshot.shelfSides.map(row => row.id).filter(isStoredId)
  const checks = await Promise.all([
    shelfIds.length > 0 ? db.select({ id: shelf.id }).from(shelf).where(and(inArray(shelf.id, shelfIds), ne(shelf.storeId, storeId))) : [],
    wallIds.length > 0 ? db.select({ id: wall.id }).from(wall).where(and(inArray(wall.id, wallIds), ne(wall.storeId, storeId))) : [],
    placementIds.length > 0 ? db.select({ id: placement.id }).from(placement).where(and(inArray(placement.id, placementIds), ne(placement.storeId, storeId))) : [],
    overrideIds.length > 0 ? db.select({ id: override.id }).from(override).where(and(inArray(override.id, overrideIds), ne(override.storeId, storeId))) : [],
    sideIds.length > 0 ? db.select({ id: shelfSide.id }).from(shelfSide).innerJoin(shelf, eq(shelf.id, shelfSide.shelfId)).where(and(inArray(shelfSide.id, sideIds), ne(shelf.storeId, storeId))) : [],
  ])
  return checks.some(rows => rows.length > 0)
}

export async function getPlanSnapshot(storeId: number): Promise<PlanSnapshot | null> {
  const [storeRow] = await db.select().from(store).where(eq(store.id, storeId))
  if (!storeRow) return null

  const shelfRows = await db.select().from(shelf).where(eq(shelf.storeId, storeId))
  const shelfIds = shelfRows.map(row => row.id)
  const shelfSideRows = shelfIds.length > 0
    ? await db.select().from(shelfSide).where(inArray(shelfSide.shelfId, shelfIds))
    : []
  const wallRows = await db.select().from(wall).where(eq(wall.storeId, storeId))
  const placementRows = await db.select().from(placement).where(eq(placement.storeId, storeId))
  const overrideRows = await db.select().from(override).where(eq(override.storeId, storeId))

  return {
    columns: storeRow.columns,
    rows: storeRow.rows,
    entrance: storeRow.entranceX !== null && storeRow.entranceY !== null ? { x: storeRow.entranceX, y: storeRow.entranceY } : null,
    checkout: storeRow.checkoutX !== null && storeRow.checkoutY !== null ? { x: storeRow.checkoutX, y: storeRow.checkoutY } : null,
    shelves: shelfRows.map(row => ({ id: row.id, name: row.name, x: row.x, y: row.y, width: row.width, height: row.height })),
    shelfSides: shelfSideRows.map(row => ({ id: row.id, shelfId: row.shelfId, side: row.side as Side, parts: row.parts })),
    walls: wallRows.map(row => ({ id: row.id, x: row.x, y: row.y, width: row.width, height: row.height })),
    placements: placementRows.map(row => ({ id: row.id, categoryId: row.categoryId, shelfId: row.shelfId, side: row.side as Side, part: row.part })),
    overrides: overrideRows.map(row => ({ id: row.id, productId: row.productId, shelfId: row.shelfId, side: row.side as Side, part: row.part })),
  }
}

export async function applyPlanSnapshot(storeId: number, snapshot: PlanSnapshot): Promise<void> {
  const [storeRow] = await db.select({ id: store.id }).from(store).where(eq(store.id, storeId))
  if (!storeRow) {
    throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
  }

  const shelfIds = new Set(snapshot.shelves.map(row => row.id))

  if (!snapshot.shelves.every(row => fitsInGrid(row, snapshot.columns, snapshot.rows))) {
    throw createError({ statusCode: 400, statusMessage: 'Dieser Stand passt nicht in das Raster.' })
  }
  if (!snapshot.walls.every(row => fitsInGrid(row, snapshot.columns, snapshot.rows))) {
    throw createError({ statusCode: 400, statusMessage: 'Dieser Stand passt nicht in das Raster.' })
  }
  if (snapshot.entrance && !pointFitsInGrid(snapshot.entrance, snapshot.columns, snapshot.rows)) {
    throw createError({ statusCode: 400, statusMessage: 'Dieser Stand passt nicht in das Raster.' })
  }
  if (snapshot.checkout && !pointFitsInGrid(snapshot.checkout, snapshot.columns, snapshot.rows)) {
    throw createError({ statusCode: 400, statusMessage: 'Dieser Stand passt nicht in das Raster.' })
  }
  if (!snapshot.shelfSides.every(row => shelfIds.has(row.shelfId))) {
    throw createError({ statusCode: 400, statusMessage: 'Dieser Stand gehört nicht zu diesem Laden.' })
  }
  if (!snapshot.placements.every(row => shelfIds.has(row.shelfId)) || !snapshot.overrides.every(row => shelfIds.has(row.shelfId))) {
    throw createError({ statusCode: 400, statusMessage: 'Dieser Stand gehört nicht zu diesem Laden.' })
  }

  if (
    hasDuplicates(snapshot.shelves.map(row => row.id))
    || hasDuplicates(snapshot.walls.map(row => row.id))
    || hasDuplicates(snapshot.shelfSides.map(row => row.id))
    || hasDuplicates(snapshot.shelfSides.map(row => `${row.shelfId}:${row.side}`))
    || hasDuplicates(snapshot.placements.map(row => row.id))
    || hasDuplicates(snapshot.placements.map(row => row.categoryId))
    || hasDuplicates(snapshot.overrides.map(row => row.id))
    || hasDuplicates(snapshot.overrides.map(row => row.productId))
  ) {
    throw createError({ statusCode: 400, statusMessage: 'Dieser Stand ist ungültig.' })
  }
  if (await idsOfOtherStores(storeId, snapshot)) {
    throw createError({ statusCode: 400, statusMessage: 'Dieser Stand gehört nicht zu diesem Laden.' })
  }

  const plan = snapshotFloorPlan(snapshot)
  const validKeys = new Set(sections(plan).map(sectionKey))
  if (!snapshot.placements.every(row => validKeys.has(sectionKey(row))) || !snapshot.overrides.every(row => validKeys.has(sectionKey(row)))) {
    throw createError({ statusCode: 400, statusMessage: 'Dieser Stand passt nicht mehr zum Lageplan.' })
  }

  const categoryIds = [...new Set(snapshot.placements.map(row => row.categoryId))]
  const existingCategoryIds = new Set(categoryIds.length > 0
    ? (await db.select({ id: category.id }).from(category).where(inArray(category.id, categoryIds))).map(row => row.id)
    : [])
  const productIds = [...new Set(snapshot.overrides.map(row => row.productId))]
  const existingProductIds = new Set(productIds.length > 0
    ? (await db.select({ id: product.id }).from(product).where(inArray(product.id, productIds))).map(row => row.id)
    : [])
  const unavailableProductIds = new Set((await db.select({ productId: productUnavailable.productId }).from(productUnavailable).where(eq(productUnavailable.storeId, storeId))).map(row => row.productId))
  const placementRows = snapshot.placements.filter(row => existingCategoryIds.has(row.categoryId))
  const overrideRows = snapshot.overrides.filter(row => existingProductIds.has(row.productId) && !unavailableProductIds.has(row.productId))

  await db.transaction(async (tx) => {
    const existingShelfIds = (await tx.select({ id: shelf.id }).from(shelf).where(eq(shelf.storeId, storeId))).map(row => row.id)
    if (existingShelfIds.length > 0) {
      await tx.delete(shelfSide).where(inArray(shelfSide.shelfId, existingShelfIds))
    }
    await tx.delete(placement).where(eq(placement.storeId, storeId))
    await tx.delete(override).where(eq(override.storeId, storeId))
    await tx.delete(shelf).where(eq(shelf.storeId, storeId))
    await tx.delete(wall).where(eq(wall.storeId, storeId))

    const storedShelves = snapshot.shelves.filter(row => isStoredId(row.id))
    if (storedShelves.length > 0) {
      await tx.insert(shelf).values(storedShelves.map(row => ({ ...row, storeId })))
    }
    const shelfIdMap = new Map<number, number>()
    for (const row of snapshot.shelves.filter(candidate => !isStoredId(candidate.id))) {
      const [created] = await tx.insert(shelf).values({ storeId, name: row.name, x: row.x, y: row.y, width: row.width, height: row.height }).returning({ id: shelf.id })
      shelfIdMap.set(row.id, created!.id)
    }
    const storedWalls = snapshot.walls.filter(row => isStoredId(row.id))
    const newWalls = snapshot.walls.filter(row => !isStoredId(row.id)).map(row => ({ storeId, x: row.x, y: row.y, width: row.width, height: row.height }))
    if (storedWalls.length > 0) {
      await tx.insert(wall).values(storedWalls.map(row => ({ ...row, storeId })))
    }
    if (newWalls.length > 0) {
      await tx.insert(wall).values(newWalls)
    }
    if (snapshot.shelfSides.length > 0) {
      await tx.insert(shelfSide).values(snapshot.shelfSides.map((row) => {
        const shelfId = shelfIdMap.get(row.shelfId) ?? row.shelfId
        return isStoredId(row.id) ? { ...row, shelfId } : { shelfId, side: row.side, parts: row.parts }
      }))
    }
    if (placementRows.length > 0) {
      await tx.insert(placement).values(placementRows.map(row => ({ ...row, storeId })))
    }
    if (overrideRows.length > 0) {
      await tx.insert(override).values(overrideRows.map(row => ({ ...row, storeId })))
    }

    await tx.update(store).set({
      columns: snapshot.columns,
      rows: snapshot.rows,
      entranceX: snapshot.entrance?.x ?? null,
      entranceY: snapshot.entrance?.y ?? null,
      checkoutX: snapshot.checkout?.x ?? null,
      checkoutY: snapshot.checkout?.y ?? null,
    }).where(eq(store.id, storeId))
  })
}
