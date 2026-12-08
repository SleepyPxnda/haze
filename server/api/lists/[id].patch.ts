import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db'
import { shoppingList } from '../../db/schema'
import { ensureListExists, nameTaken } from '../../utils/shoppingList'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, paramsSchema.parse)
  const input = await readValidatedBody(event, shoppingListUpdateSchema.parse)

  await ensureListExists(id)

  if (input.name !== undefined && await nameTaken(input.name, id)) {
    throw createError({ statusCode: 409, statusMessage: 'Diese Liste gibt es schon.' })
  }

  const [updated] = await db.update(shoppingList).set({
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.lastStoreId !== undefined ? { lastStoreId: input.lastStoreId } : {}),
  }).where(eq(shoppingList.id, id)).returning()

  return updated
})
