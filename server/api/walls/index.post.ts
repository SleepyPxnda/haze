import { wallPlacementIsValid } from '#shared/utils/floorPlan'
import { db } from '../../db'
import { wall } from '../../db/schema'
import { pruneStalePlaces } from '../../utils/productPlace'

export default defineEventHandler(async (event) => {
  const input = await readValidatedBody(event, wallCreateSchema.parse)

  const loaded = await loadFloorPlan(input.storeId)
  if (!loaded) {
    throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
  }

  const rectangle = { x: input.x, y: input.y, width: input.width, height: input.height }
  if (!wallPlacementIsValid(loaded.plan, rectangle)) {
    throw createError({ statusCode: 400, statusMessage: 'Die Wand passt dort nicht hin.' })
  }

  const [created] = await db.insert(wall).values({ storeId: input.storeId, ...rectangle }).returning()
  const { removedPlaces } = await pruneStalePlaces(input.storeId)
  return { ...created, removedPlaces }
})
