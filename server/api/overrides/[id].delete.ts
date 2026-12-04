import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db'
import { override } from '../../db/schema'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, paramsSchema.parse)

  const [deleted] = await db.delete(override).where(eq(override.id, id)).returning()
  if (!deleted) {
    throw createError({ statusCode: 404, statusMessage: 'Ausnahme nicht gefunden.' })
  }
  return { ok: true }
})
