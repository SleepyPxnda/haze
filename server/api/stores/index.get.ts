import { count } from 'drizzle-orm'
import { storeReadiness } from '#shared/utils/floorPlan'
import { db } from '../../db'
import { placement, shelf, store, wall } from '../../db/schema'

export default defineEventHandler(async () => {
  const storeRows = await db.select().from(store)
  const shelfRows = await db.select({ id: shelf.id, storeId: shelf.storeId, name: shelf.name, x: shelf.x, y: shelf.y, width: shelf.width, height: shelf.height }).from(shelf)
  const wallRows = await db.select({ id: wall.id, storeId: wall.storeId, x: wall.x, y: wall.y, width: wall.width, height: wall.height }).from(wall)
  const placementCountRows = await db.select({ storeId: placement.storeId, total: count(placement.id) }).from(placement).groupBy(placement.storeId)
  const placementCountByStoreId = new Map(placementCountRows.map(row => [row.storeId, row.total]))

  return storeRows
    .map((row) => {
      const shelves = shelfRows.filter(shelfRow => shelfRow.storeId === row.id).map(shelfRow => ({ ...shelfRow, sides: {} }))
      const walls = wallRows.filter(wallRow => wallRow.storeId === row.id)
      const plan = {
        columns: row.columns,
        rows: row.rows,
        entrance: row.entranceX !== null && row.entranceY !== null ? { x: row.entranceX, y: row.entranceY } : null,
        checkout: row.checkoutX !== null && row.checkoutY !== null ? { x: row.checkoutX, y: row.checkoutY } : null,
        shelves,
        walls,
      }
      const placementCount = placementCountByStoreId.get(row.id) ?? 0
      return {
        id: row.id,
        name: row.name,
        hasPlan: shelves.length > 0,
        readiness: storeReadiness(plan, Array.from({ length: placementCount })),
      }
    })
    .sort((first, second) => first.name.localeCompare(second.name, 'de', { sensitivity: 'base' }))
})
