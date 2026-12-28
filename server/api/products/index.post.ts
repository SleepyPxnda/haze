import { sameName } from '#shared/utils/names'
import { db } from '../../db'
import { product } from '../../db/schema'

export default defineEventHandler(async (event) => {
  const { name, icon } = await readValidatedBody(event, productSchema.parse)

  const rows = await db.select({ name: product.name }).from(product)
  if (rows.some(row => sameName(row.name, name))) {
    throw createError({ statusCode: 409, statusMessage: 'Dieses Produkt gibt es schon.' })
  }

  const [created] = await db.insert(product).values({ name, icon }).returning()
  return created
})
