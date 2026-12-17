import { and, eq } from 'drizzle-orm'
import { db } from '../db'
import { productPlace, productUnavailable } from '../db/schema'

export async function replaceUnavailableStores(productId: number, storeIds: number[]) {
  const uniqueStoreIds = [...new Set(storeIds)]
  await db.transaction(async (tx) => {
    await tx.delete(productUnavailable).where(eq(productUnavailable.productId, productId))
    if (uniqueStoreIds.length > 0) {
      await tx.insert(productUnavailable).values(uniqueStoreIds.map(storeId => ({ productId, storeId })))
    }
  })
}

export async function markUnavailableInStore(storeId: number, productId: number) {
  return await db.transaction(async (tx) => {
    await tx.delete(productPlace).where(and(eq(productPlace.storeId, storeId), eq(productPlace.productId, productId)))
    const [created] = await tx
      .insert(productUnavailable)
      .values({ productId, storeId })
      .onConflictDoNothing()
      .returning()
    if (created) return created
    const [existingRow] = await tx
      .select()
      .from(productUnavailable)
      .where(and(eq(productUnavailable.productId, productId), eq(productUnavailable.storeId, storeId)))
    return existingRow!
  })
}

export async function unmarkUnavailableInStore(storeId: number, productId: number) {
  const [deleted] = await db
    .delete(productUnavailable)
    .where(and(eq(productUnavailable.storeId, storeId), eq(productUnavailable.productId, productId)))
    .returning()
  return deleted
}
