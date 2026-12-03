import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { sameName } from '#shared/utils/names'
import { db } from '../../db'
import { category } from '../../db/schema'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, paramsSchema.parse)
  const { name } = await readValidatedBody(event, categorySchema.parse)

  const rows = await db.select({ id: category.id, name: category.name }).from(category)
  if (rows.some(row => row.id !== id && sameName(row.name, name))) {
    throw createError({ statusCode: 409, statusMessage: 'Diese Kategorie gibt es schon.' })
  }

  const [updated] = await db.update(category).set({ name }).where(eq(category.id, id)).returning()
  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: 'Kategorie nicht gefunden.' })
  }
  return updated
})
