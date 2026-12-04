import { eq } from 'drizzle-orm'
import { findSection } from '#shared/utils/floorPlan'
import { db } from '../../db'
import { override, product } from '../../db/schema'

export default defineEventHandler(async (event) => {
  const input = await readValidatedBody(event, overrideCreateSchema.parse)

  const loaded = await loadFloorPlan(input.storeId)
  if (!loaded) {
    throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
  }

  const [existingProduct] = await db.select({ id: product.id }).from(product).where(eq(product.id, input.productId))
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

  const [created] = await db.insert(override).values({
    storeId: input.storeId,
    productId: input.productId,
    shelfId: input.shelfId,
    side: input.side,
    part: input.part,
  }).onConflictDoUpdate({
    target: [override.storeId, override.productId],
    set: { shelfId: input.shelfId, side: input.side, part: input.part },
  }).returning()

  return created
})
