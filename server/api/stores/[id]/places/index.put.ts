import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { findSection } from '#shared/utils/floorPlan'
import { db } from '../../../../db'
import { product, productPlace } from '../../../../db/schema'
import { productPlaceSetSchema } from '../../../../utils/productPlace'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, paramsSchema.parse)
  const input = await readValidatedBody(event, productPlaceSetSchema.parse)

  const loaded = await loadFloorPlan(id)
  if (!loaded) {
    throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
  }

  const [existingProduct] = await db.select({ id: product.id, name: product.name }).from(product).where(eq(product.id, input.productId))
  if (!existingProduct) {
    throw createError({ statusCode: 404, statusMessage: 'Produkt nicht gefunden.' })
  }

  const section = findSection(loaded.plan, { shelfId: input.shelfId, side: input.side, part: input.part })
  if (!section) {
    throw createError({ statusCode: 400, statusMessage: 'Diesen Abschnitt gibt es nicht.' })
  }
  if (section.reachable === false) {
    throw createError({ statusCode: 400, statusMessage: 'Dieser Abschnitt ist nicht erreichbar.' })
  }

  const [created] = await db.insert(productPlace).values({
    storeId: id,
    productId: input.productId,
    shelfId: input.shelfId,
    side: input.side,
    part: input.part,
  }).onConflictDoUpdate({
    target: [productPlace.storeId, productPlace.productId],
    set: { shelfId: input.shelfId, side: input.side, part: input.part },
  }).returning()

  return { ...created, productName: existingProduct.name }
})
