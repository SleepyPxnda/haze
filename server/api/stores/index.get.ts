import { db } from '../../db'
import { store } from '../../db/schema'

export default defineEventHandler(async () => {
  const rows = await db.select().from(store)
  return rows.sort((first, second) => first.name.localeCompare(second.name, 'de', { sensitivity: 'base' }))
})
