import { eq } from 'drizzle-orm'
import { sameName } from '#shared/utils/names'
import { db } from '../../db'
import { category, product } from '../../db/schema'

export default defineEventHandler(async (event) => {
  const { name, categoryId } = await readValidatedBody(event, productSchema.parse)

  const rows = await db.select({ name: product.name }).from(product)
  if (rows.some(row => sameName(row.name, name))) {
    throw createError({ statusCode: 409, statusMessage: 'Dieses Produkt gibt es schon.' })
  }

  if (categoryId) {
    const [existingCategory] = await db.select({ id: category.id }).from(category).where(eq(category.id, categoryId))
    if (!existingCategory) {
      throw createError({ statusCode: 400, statusMessage: 'Diese Kategorie gibt es nicht.' })
    }
  }

  const [created] = await db.insert(product).values({ name, categoryId: categoryId ?? null }).returning()
  return created
})
