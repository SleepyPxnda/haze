import { sql } from 'drizzle-orm'
import { db } from '../../db'
import { shelf, store } from '../../db/schema'

export default defineEventHandler(async () => {
  const rows = await db
    .select({ id: store.id, name: store.name, shelfCount: sql<number>`count(${shelf.id})` })
    .from(store)
    .leftJoin(shelf, sql`${shelf.storeId} = ${store.id}`)
    .groupBy(store.id)

  return rows
    .map(row => ({ id: row.id, name: row.name, hasPlan: row.shelfCount > 0 }))
    .sort((first, second) => first.name.localeCompare(second.name, 'de', { sensitivity: 'base' }))
})
