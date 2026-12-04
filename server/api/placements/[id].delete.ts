import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db'
import { placement } from '../../db/schema'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, paramsSchema.parse)

  const [deleted] = await db.delete(placement).where(eq(placement.id, id)).returning()
  if (!deleted) {
    throw createError({ statusCode: 404, statusMessage: 'Platzierung nicht gefunden.' })
  }
  return { ok: true }
})
