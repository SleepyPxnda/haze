import { z } from 'zod'
import { db } from '../../db'
import { product, productPlace, productUnavailable } from '../../db/schema'

const querySchema = z.object({
  q: z.string().trim().optional(),
})

export default defineEventHandler(async (event) => {
  const { q } = await getValidatedQuery(event, querySchema.parse)

  const rows = await db.select({ id: product.id, name: product.name, icon: product.icon, createdAt: product.createdAt }).from(product)

  const unavailableRows = await db.select({ productId: productUnavailable.productId, storeId: productUnavailable.storeId }).from(productUnavailable)
  const unavailableByProduct = new Map<number, number[]>()
  for (const row of unavailableRows) {
    const existing = unavailableByProduct.get(row.productId)
    if (existing) existing.push(row.storeId)
    else unavailableByProduct.set(row.productId, [row.storeId])
  }

  const placeRows = await db.select({ productId: productPlace.productId, storeId: productPlace.storeId }).from(productPlace)
  const placedStoreCountByProduct = new Map<number, number>()
  for (const row of placeRows) {
    placedStoreCountByProduct.set(row.productId, (placedStoreCountByProduct.get(row.productId) ?? 0) + 1)
  }

  const filtered = rows.filter((row) => {
    if (q && !row.name.toLowerCase().includes(q.toLowerCase())) return false
    return true
  })

  return filtered
    .map(row => ({
      ...row,
      unavailableStoreIds: unavailableByProduct.get(row.id) ?? [],
      placedStoreCount: placedStoreCountByProduct.get(row.id) ?? 0,
    }))
    .sort((first, second) => first.name.localeCompare(second.name, 'de', { sensitivity: 'base' }))
})
