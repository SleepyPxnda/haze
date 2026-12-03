import { sql } from 'drizzle-orm'
import { db } from '../../db'
import { store } from '../../db/schema'

export default defineEventHandler(async (event) => {
  const { name } = await readValidatedBody(event, storeSchema.parse)

  const [existing] = await db.select().from(store).where(sql`lower(${store.name}) = lower(${name})`)
  if (existing) {
    throw createError({ statusCode: 409, statusMessage: 'Diesen Laden gibt es schon.' })
  }

  const [created] = await db.insert(store).values({ name }).returning()
  return created
})
