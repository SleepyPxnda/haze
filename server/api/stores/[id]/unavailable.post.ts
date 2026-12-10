import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../../db'
import { product, store } from '../../../db/schema'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })
const bodySchema = z.object({ productId: z.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, paramsSchema.parse)
  const { productId } = await readValidatedBody(event, bodySchema.parse)

  const [existingStore] = await db.select({ id: store.id }).from(store).where(eq(store.id, id))
  if (!existingStore) {
    throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
  }
  const [existingProduct] = await db.select({ id: product.id }).from(product).where(eq(product.id, productId))
  if (!existingProduct) {
    throw createError({ statusCode: 404, statusMessage: 'Produkt nicht gefunden.' })
  }

  return await markUnavailableInStore(id, productId)
})
