import { eq } from 'drizzle-orm'
import { findSection } from '#shared/utils/floorPlan'
import { db } from '../../db'
import { category, placement } from '../../db/schema'

export default defineEventHandler(async (event) => {
  const input = await readValidatedBody(event, placementCreateSchema.parse)

  const loaded = await loadFloorPlan(input.storeId)
  if (!loaded) {
    throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
  }

  const [existingCategory] = await db.select({ id: category.id }).from(category).where(eq(category.id, input.categoryId))
  if (!existingCategory) {
    throw createError({ statusCode: 404, statusMessage: 'Kategorie nicht gefunden.' })
  }

  const section = findSection(loaded.plan, { shelfId: input.shelfId, side: input.side, part: input.part })
  if (!section) {
    throw createError({ statusCode: 400, statusMessage: 'Diesen Abschnitt gibt es nicht.' })
  }
  if (section.reachable === false) {
    throw createError({ statusCode: 400, statusMessage: 'Dieser Abschnitt ist nicht erreichbar.' })
  }

  const [created] = await db.insert(placement).values({
    storeId: input.storeId,
    categoryId: input.categoryId,
    shelfId: input.shelfId,
    side: input.side,
    part: input.part,
  }).onConflictDoUpdate({
    target: [placement.storeId, placement.categoryId],
    set: { shelfId: input.shelfId, side: input.side, part: input.part },
  }).returning()

  return created
})
