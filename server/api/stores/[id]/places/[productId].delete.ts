import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../../../db'
import { productPlace } from '../../../../db/schema'

const paramsSchema = z.object({ id: z.coerce.number().int().positive(), productId: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id, productId } = await getValidatedRouterParams(event, paramsSchema.parse)

  const [deleted] = await db.delete(productPlace).where(and(eq(productPlace.storeId, id), eq(productPlace.productId, productId))).returning()
  if (!deleted) {
    throw createError({ statusCode: 404, statusMessage: 'Platz nicht gefunden.' })
  }
  return { ok: true }
})
