import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db'
import { shelf } from '../../db/schema'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, paramsSchema.parse)

  const removedPlacements = await placementCountForShelf(id)
  const removedExceptions = await overrideCountForShelf(id)

  const [deleted] = await db.delete(shelf).where(eq(shelf.id, id)).returning()
  if (!deleted) {
    throw createError({ statusCode: 404, statusMessage: 'Regal nicht gefunden.' })
  }
  return { ok: true, removedPlacements, removedExceptions }
})
