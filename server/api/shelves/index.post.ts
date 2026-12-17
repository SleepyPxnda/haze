import { nextShelfName, shelfPlacementIsValid } from '#shared/utils/floorPlan'
import { db } from '../../db'
import { shelf } from '../../db/schema'
import { pruneStalePlaces } from '../../utils/productPlace'

export default defineEventHandler(async (event) => {
  const input = await readValidatedBody(event, shelfCreateSchema.parse)

  const loaded = await loadFloorPlan(input.storeId)
  if (!loaded) {
    throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
  }

  const rectangle = { x: input.x, y: input.y, width: input.width, height: input.height }
  if (!shelfPlacementIsValid(loaded.plan, rectangle)) {
    throw createError({ statusCode: 400, statusMessage: 'Das Regal passt dort nicht hin.' })
  }

  const name = nextShelfName(loaded.plan.shelves.map(existing => existing.name))
  const [created] = await db.insert(shelf).values({ storeId: input.storeId, name, ...rectangle }).returning()
  const { removedPlaces } = await pruneStalePlaces(input.storeId)
  return { ...created, sides: {}, removedPlaces }
})
