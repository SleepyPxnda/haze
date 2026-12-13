import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db'
import { category, product, productUnavailable } from '../../db/schema'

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

  const unavailableRows = await db.select({ productId: productUnavailable.productId, storeId: productUnavailable.storeId }).from(productUnavailable)
  const unavailableByProduct = new Map<number, number[]>()
  for (const row of unavailableRows) {
    const existing = unavailableByProduct.get(row.productId)
    if (existing) existing.push(row.storeId)
    else unavailableByProduct.set(row.productId, [row.storeId])
  }

  const filtered = rows.filter((row) => {
    if (q && !row.name.toLowerCase().includes(q.toLowerCase())) return false
    if (categoryFilter === 'none' && row.categoryId !== null) return false
    if (categoryFilter && categoryFilter !== 'none' && String(row.categoryId) !== categoryFilter) return false
    return true
  })

  return filtered
    .map(row => ({ ...row, unavailableStoreIds: unavailableByProduct.get(row.id) ?? [] }))
    .sort((first, second) => first.name.localeCompare(second.name, 'de', { sensitivity: 'base' }))
})
