import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db'
import { wall } from '../../db/schema'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, paramsSchema.parse)

  const [deleted] = await db.delete(wall).where(eq(wall.id, id)).returning()
  if (!deleted) {
    throw createError({ statusCode: 404, statusMessage: 'Wand nicht gefunden.' })
  }
  return { ok: true }
})
