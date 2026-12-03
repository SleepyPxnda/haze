import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { sameName } from '#shared/utils/names'
import { db } from '../../db'
import { category, product } from '../../db/schema'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, paramsSchema.parse)
  const { name, categoryId } = await readValidatedBody(event, productSchema.parse)

  const rows = await db.select({ id: product.id, name: product.name }).from(product)
  if (rows.some(row => row.id !== id && sameName(row.name, name))) {
    throw createError({ statusCode: 409, statusMessage: 'Dieses Produkt gibt es schon.' })
  }

  if (categoryId) {
    const [existingCategory] = await db.select({ id: category.id }).from(category).where(eq(category.id, categoryId))
    if (!existingCategory) {
      throw createError({ statusCode: 400, statusMessage: 'Diese Kategorie gibt es nicht.' })
    }
  }

  const changes = categoryId === undefined ? { name } : { name, categoryId }
  const [updated] = await db.update(product).set(changes).where(eq(product.id, id)).returning()
  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: 'Produkt nicht gefunden.' })
  }
  return updated
})
