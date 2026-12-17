import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { maxPartsForSide, sectionSides } from '#shared/utils/floorPlan'
import { db } from '../../../db'
import { shelf, shelfSide } from '../../../db/schema'
import { pruneStalePlaces } from '../../../utils/productPlace'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, paramsSchema.parse)
  const { side, parts } = await readValidatedBody(event, shelfSideSchema.parse)

  const [existing] = await db.select().from(shelf).where(eq(shelf.id, id))
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: 'Regal nicht gefunden.' })
  }

  const loaded = await loadFloorPlan(existing.storeId)
  if (!loaded) {
    throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
  }

  const facingSides = sectionSides(loaded.plan, existing)
  if (!facingSides.includes(side)) {
    throw createError({ statusCode: 400, statusMessage: 'Diese Seite grenzt an keinen Gang.' })
  }

  const length = side === 'top' || side === 'bottom' ? existing.width : existing.height
  if (parts > maxPartsForSide(length)) {
    throw createError({ statusCode: 400, statusMessage: 'Diese Seite hat zu wenig Felder für so viele Teile.' })
  }

  if (parts > 1) {
    await db.insert(shelfSide).values({ shelfId: id, side, parts })
      .onConflictDoUpdate({ target: [shelfSide.shelfId, shelfSide.side], set: { parts } })
  }
  else {
    await db.delete(shelfSide).where(and(eq(shelfSide.shelfId, id), eq(shelfSide.side, side)))
  }

  const { removedPlaces } = await pruneStalePlaces(existing.storeId)

  return { side, parts, removedPlaces }
})
