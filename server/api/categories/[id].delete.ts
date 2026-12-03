import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db'
import { category } from '../../db/schema'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = paramsSchema.parse(event.context.params)

  const [deleted] = await db.delete(category).where(eq(category.id, id)).returning()
  if (!deleted) {
    throw createError({ statusCode: 404, statusMessage: 'Kategorie nicht gefunden.' })
  }
  return { ok: true }
})
