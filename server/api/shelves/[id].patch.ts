import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { shelfPlacementIsValid } from '#shared/utils/floorPlan'
import { sameName } from '#shared/utils/names'
import { db } from '../../db'
import { shelf } from '../../db/schema'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, paramsSchema.parse)
  const input = await readValidatedBody(event, shelfUpdateSchema.parse)

  const [existing] = await db.select().from(shelf).where(eq(shelf.id, id))
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: 'Regal nicht gefunden.' })
  }

  const loaded = await loadFloorPlan(existing.storeId)
  if (!loaded) {
    throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
  }

  if (input.name !== undefined) {
    const siblings = loaded.plan.shelves.filter(sibling => sibling.id !== id)
    if (siblings.some(sibling => sameName(sibling.name, input.name as string))) {
      throw createError({ statusCode: 409, statusMessage: 'Dieses Regal gibt es schon.' })
    }
  }

  const rectangle = {
    x: input.x ?? existing.x,
    y: input.y ?? existing.y,
    width: input.width ?? existing.width,
    height: input.height ?? existing.height,
  }
  if (input.x !== undefined || input.y !== undefined || input.width !== undefined || input.height !== undefined) {
    if (!shelfPlacementIsValid(loaded.plan, rectangle, id)) {
      throw createError({ statusCode: 400, statusMessage: 'Das Regal passt dort nicht hin.' })
    }
  }

  const [updated] = await db.update(shelf).set({
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...rectangle,
  }).where(eq(shelf.id, id)).returning()

  const { removedPlacements, removedExceptions } = input.x !== undefined || input.y !== undefined || input.width !== undefined || input.height !== undefined
    ? await pruneStalePlacements(existing.storeId)
    : { removedPlacements: 0, removedExceptions: 0 }

  return { ...updated, removedPlacements, removedExceptions }
})
