import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { sameName } from '#shared/utils/names'
import { db } from '../../db'
import { store } from '../../db/schema'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, paramsSchema.parse)
  const { name } = await readValidatedBody(event, storeSchema.parse)

  const rows = await db.select({ id: store.id, name: store.name }).from(store)
  if (rows.some(row => row.id !== id && sameName(row.name, name))) {
    throw createError({ statusCode: 409, statusMessage: 'Diesen Laden gibt es schon.' })
  }

  const [updated] = await db.update(store).set({ name }).where(eq(store.id, id)).returning()
  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
  }
  return updated
})
