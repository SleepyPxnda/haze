import { sql } from 'drizzle-orm'
import { db } from '../../db'
import { product } from '../../db/schema'

export default defineEventHandler(async (event) => {
  const { name, categoryId } = await readValidatedBody(event, productSchema.parse)

  const [existing] = await db.select().from(product).where(sql`lower(${product.name}) = lower(${name})`)
  if (existing) {
    throw createError({ statusCode: 409, statusMessage: 'Dieses Produkt gibt es schon.' })
  }

  const [created] = await db.insert(product).values({ name, categoryId: categoryId ?? null }).returning()
  return created
})
