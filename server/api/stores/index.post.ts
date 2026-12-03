import { sameName } from '#shared/utils/names'
import { db } from '../../db'
import { store } from '../../db/schema'

export default defineEventHandler(async (event) => {
  const { name } = await readValidatedBody(event, storeSchema.parse)

  const rows = await db.select({ name: store.name }).from(store)
  if (rows.some(row => sameName(row.name, name))) {
    throw createError({ statusCode: 409, statusMessage: 'Diesen Laden gibt es schon.' })
  }

  const [created] = await db.insert(store).values({ name }).returning()
  return created
})
