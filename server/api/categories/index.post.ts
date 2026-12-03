import { sql } from 'drizzle-orm'
import { db } from '../../db'
import { category } from '../../db/schema'

export default defineEventHandler(async (event) => {
  const { name } = await readValidatedBody(event, categorySchema.parse)

  const [existing] = await db.select().from(category).where(sql`lower(${category.name}) = lower(${name})`)
  if (existing) {
    throw createError({ statusCode: 409, statusMessage: 'Diese Kategorie gibt es schon.' })
  }

  const [created] = await db.insert(category).values({ name }).returning()
  return created
})
