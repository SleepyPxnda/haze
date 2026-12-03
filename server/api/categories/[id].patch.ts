import { eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db'
import { category } from '../../db/schema'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = paramsSchema.parse(event.context.params)
  const { name } = await readValidatedBody(event, categorySchema.parse)

  const [existing] = await db.select().from(category).where(sql`lower(${category.name}) = lower(${name})`)
  if (existing && existing.id !== id) {
    throw createError({ statusCode: 409, statusMessage: 'Diese Kategorie gibt es schon.' })
  }

  const [updated] = await db.update(category).set({ name }).where(eq(category.id, id)).returning()
  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: 'Kategorie nicht gefunden.' })
  }
  return updated
})
