import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { gridShrinkIsValid, shelfPlacementIsValid } from '#shared/utils/floorPlan'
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
  if ((input.columns !== undefined || input.rows !== undefined) && !gridShrinkIsValid(loaded.plan, columns, rows)) {
    throw createError({ statusCode: 400, statusMessage: 'Das Raster ist für den bestehenden Lageplan zu klein.' })
  }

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

  const [updated] = await db.update(store).set({
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.columns !== undefined ? { columns: input.columns } : {}),
    ...(input.rows !== undefined ? { rows: input.rows } : {}),
    ...(input.entrance !== undefined ? { entranceX: input.entrance?.x ?? null, entranceY: input.entrance?.y ?? null } : {}),
    ...(input.checkout !== undefined ? { checkoutX: input.checkout?.x ?? null, checkoutY: input.checkout?.y ?? null } : {}),
  }).where(eq(store.id, id)).returning()

  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
  }
  const { removedPlacements, removedExceptions } = input.columns !== undefined || input.rows !== undefined
    ? await pruneStalePlacements(id)
    : { removedPlacements: 0, removedExceptions: 0 }
  return { ...updated, removedPlacements, removedExceptions }
})
