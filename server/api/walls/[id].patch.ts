import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { wallPlacementIsValid } from '#shared/utils/floorPlan'
import { db } from '../../db'
import { wall } from '../../db/schema'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, paramsSchema.parse)
  const input = await readValidatedBody(event, wallUpdateSchema.parse)

  const [existing] = await db.select().from(wall).where(eq(wall.id, id))
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: 'Wand nicht gefunden.' })
  }

  const loaded = await loadFloorPlan(existing.storeId)
  if (!loaded) {
    throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
  }

  const rectangle = {
    x: input.x ?? existing.x,
    y: input.y ?? existing.y,
    width: input.width ?? existing.width,
    height: input.height ?? existing.height,
  }
  if (input.x !== undefined || input.y !== undefined || input.width !== undefined || input.height !== undefined) {
    if (!wallPlacementIsValid(loaded.plan, rectangle, id)) {
      throw createError({ statusCode: 400, statusMessage: 'Die Wand passt dort nicht hin.' })
    }
  }

  const [updated] = await db.update(wall).set(rectangle).where(eq(wall.id, id)).returning()
  const { removedPlacements, removedExceptions } = input.x !== undefined || input.y !== undefined || input.width !== undefined || input.height !== undefined
    ? await pruneStalePlacements(existing.storeId)
    : { removedPlacements: 0, removedExceptions: 0 }
  return { ...updated, removedPlacements, removedExceptions }
})
