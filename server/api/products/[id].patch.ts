import { eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db'
import { product } from '../../db/schema'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = paramsSchema.parse(event.context.params)
  const { name, categoryId } = await readValidatedBody(event, productSchema.parse)

  const [existing] = await db.select().from(product).where(sql`lower(${product.name}) = lower(${name})`)
  if (existing && existing.id !== id) {
    throw createError({ statusCode: 409, statusMessage: 'Dieses Produkt gibt es schon.' })
  }

  const [updated] = await db.update(product).set({ name, categoryId: categoryId ?? null }).where(eq(product.id, id)).returning()
  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: 'Produkt nicht gefunden.' })
  }
  return updated
})
