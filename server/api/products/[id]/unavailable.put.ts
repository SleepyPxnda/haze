import { eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../../db'
import { product, store } from '../../../db/schema'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, paramsSchema.parse)
  const { storeIds } = await readValidatedBody(event, productUnavailableSchema.parse)

  const [existingProduct] = await db.select({ id: product.id }).from(product).where(eq(product.id, id))
  if (!existingProduct) {
    throw createError({ statusCode: 404, statusMessage: 'Produkt nicht gefunden.' })
  }

  if (storeIds.length > 0) {
    const existingStores = await db.select({ id: store.id }).from(store).where(inArray(store.id, storeIds))
    if (existingStores.length !== new Set(storeIds).size) {
      throw createError({ statusCode: 400, statusMessage: 'Diesen Laden gibt es nicht.' })
    }
  }

  await replaceUnavailableStores(id, storeIds)

  return { storeIds: [...new Set(storeIds)] }
})
