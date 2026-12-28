import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { sameName } from '#shared/utils/names'
import { db } from '../../db'
import { product } from '../../db/schema'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, paramsSchema.parse)
  const { name, icon } = await readValidatedBody(event, productSchema.parse)

  const rows = await db.select({ id: product.id, name: product.name }).from(product)
  if (rows.some(row => row.id !== id && sameName(row.name, name))) {
    throw createError({ statusCode: 409, statusMessage: 'Dieses Produkt gibt es schon.' })
  }

  const [updated] = await db.update(product).set({ name, icon }).where(eq(product.id, id)).returning()
  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: 'Produkt nicht gefunden.' })
  }
  return updated
})
