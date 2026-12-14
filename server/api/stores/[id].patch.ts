import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { shelfPlacementIsValid } from '#shared/utils/floorPlan'
import { sameName } from '#shared/utils/names'
import { db } from '../../db'
import { store } from '../../db/schema'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, paramsSchema.parse)
  const input = await readValidatedBody(event, storePlanSchema.parse)

  const loaded = await loadFloorPlan(id)
  if (!loaded) {
    throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
  }

  if (input.name !== undefined) {
    const rows = await db.select({ id: store.id, name: store.name }).from(store)
    if (rows.some(row => row.id !== id && sameName(row.name, input.name as string))) {
      throw createError({ statusCode: 409, statusMessage: 'Diesen Laden gibt es schon.' })
    }
  }

  const columns = input.columns ?? loaded.plan.columns
  const rows = input.rows ?? loaded.plan.rows

  if (input.entrance) {
    const basis = { ...loaded.plan, columns, rows, entrance: null }
    if (!shelfPlacementIsValid(basis, { x: input.entrance.x, y: input.entrance.y, width: 1, height: 1 })) {
      throw createError({ statusCode: 400, statusMessage: 'Der Eingang muss auf einem freien Feld liegen.' })
    }
  }

  if (input.checkout) {
    const basis = { ...loaded.plan, columns, rows, checkout: null }
    if (!shelfPlacementIsValid(basis, { x: input.checkout.x, y: input.checkout.y, width: 1, height: 1 })) {
      throw createError({ statusCode: 400, statusMessage: 'Die Kasse muss auf einem freien Feld liegen.' })
    }
  }

  const resize = input.columns !== undefined || input.rows !== undefined
    ? await applyGridResize(id, columns, rows)
    : null

  const updates: Partial<typeof store.$inferInsert> = {}
  if (input.name !== undefined) updates.name = input.name
  if (input.entrance !== undefined) {
    updates.entranceX = input.entrance?.x ?? null
    updates.entranceY = input.entrance?.y ?? null
  }
  if (input.checkout !== undefined) {
    updates.checkoutX = input.checkout?.x ?? null
    updates.checkoutY = input.checkout?.y ?? null
  }

  const [updated] = Object.keys(updates).length > 0
    ? await db.update(store).set(updates).where(eq(store.id, id)).returning()
    : await db.select().from(store).where(eq(store.id, id))

  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
  }
  return {
    ...updated,
    removedPlacements: resize?.removedPlacements ?? 0,
    removedExceptions: resize?.removedExceptions ?? 0,
    removedShelves: resize?.removedShelves ?? 0,
    removedWalls: resize?.removedWalls ?? 0,
  }
})
