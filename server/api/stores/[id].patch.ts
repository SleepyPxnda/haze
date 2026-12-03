import { eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db'
import { store } from '../../db/schema'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = paramsSchema.parse(event.context.params)
  const { name } = await readValidatedBody(event, storeSchema.parse)

  const [existing] = await db.select().from(store).where(sql`lower(${store.name}) = lower(${name})`)
  if (existing && existing.id !== id) {
    throw createError({ statusCode: 409, statusMessage: 'Diesen Laden gibt es schon.' })
  }

  const [updated] = await db.update(store).set({ name }).where(eq(store.id, id)).returning()
  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
  }
  return updated
})
