import { count, eq } from 'drizzle-orm'
import { db } from '../../db'
import { category, product } from '../../db/schema'

export default defineEventHandler(async () => {
  const rows = await db
    .select({ id: category.id, name: category.name, createdAt: category.createdAt, productCount: count(product.id) })
    .from(category)
    .leftJoin(product, eq(product.categoryId, category.id))
    .groupBy(category.id)

  return rows.sort((first, second) => first.name.localeCompare(second.name, 'de', { sensitivity: 'base' }))
})
