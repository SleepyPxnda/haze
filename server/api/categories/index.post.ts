import { sameName } from '#shared/utils/names'
import { db } from '../../db'
import { category } from '../../db/schema'

export default defineEventHandler(async (event) => {
  const { name } = await readValidatedBody(event, categorySchema.parse)

  const rows = await db.select({ name: category.name }).from(category)
  if (rows.some(row => sameName(row.name, name))) {
    throw createError({ statusCode: 409, statusMessage: 'Diese Kategorie gibt es schon.' })
  }

  const [created] = await db.insert(category).values({ name }).returning()
  return created
})
