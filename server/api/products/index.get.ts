import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db'
import { category, product } from '../../db/schema'

const querySchema = z.object({
  q: z.string().trim().optional(),
  category: z.string().trim().optional(),
})

export default defineEventHandler(async (event) => {
  const { q, category: categoryFilter } = await getValidatedQuery(event, querySchema.parse)

  const rows = await db
    .select({ id: product.id, name: product.name, categoryId: product.categoryId, createdAt: product.createdAt, categoryName: category.name })
    .from(product)
    .leftJoin(category, eq(product.categoryId, category.id))

  const filtered = rows.filter((row) => {
    if (q && !row.name.toLowerCase().includes(q.toLowerCase())) return false
    if (categoryFilter === 'none' && row.categoryId !== null) return false
    if (categoryFilter && categoryFilter !== 'none' && String(row.categoryId) !== categoryFilter) return false
    return true
  })

  return filtered.sort((first, second) => first.name.localeCompare(second.name, 'de', { sensitivity: 'base' }))
})
