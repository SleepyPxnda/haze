import { db } from '../../db'
import { shoppingList } from '../../db/schema'
import { nameTaken } from '../../utils/shoppingList'

export default defineEventHandler(async (event) => {
  const { name } = await readValidatedBody(event, shoppingListCreateSchema.parse)

  if (await nameTaken(name)) {
    throw createError({ statusCode: 409, statusMessage: 'Diese Liste gibt es schon.' })
  }

  const [created] = await db.insert(shoppingList).values({ name }).returning()
  return { id: created!.id, name: created!.name, lastStoreId: created!.lastStoreId, openCount: 0 }
})
