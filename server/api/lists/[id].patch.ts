import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db'
import { shoppingList, store } from '../../db/schema'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, paramsSchema.parse)
  const input = await readValidatedBody(event, shoppingListUpdateSchema.parse)

  await ensureListExists(id)

  if (input.name !== undefined && await nameTaken(input.name, id)) {
    throw createError({ statusCode: 409, statusMessage: 'Diese Liste gibt es schon.' })
  }

  if (input.lastStoreId !== undefined && input.lastStoreId !== null) {
    const [existingStore] = await db.select({ id: store.id }).from(store).where(eq(store.id, input.lastStoreId))
    if (!existingStore) {
      throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
    }
  }

  const [updated] = await db.update(shoppingList).set({
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.lastStoreId !== undefined ? { lastStoreId: input.lastStoreId } : {}),
  }).where(eq(shoppingList.id, id)).returning()

  return updated
})
