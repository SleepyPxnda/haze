import { findSection } from '#shared/utils/floorPlan'
import { db } from '../../db'
import { placement } from '../../db/schema'

export default defineEventHandler(async (event) => {
  const input = await readValidatedBody(event, placementCreateSchema.parse)

  const loaded = await loadFloorPlan(input.storeId)
  if (!loaded) {
    throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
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
