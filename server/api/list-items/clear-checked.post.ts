import { and, eq } from 'drizzle-orm'
import { db } from '../../db'
import { listItem } from '../../db/schema'
import { ensureListExists } from '../../utils/shoppingList'

export default defineEventHandler(async (event) => {
  const { listId } = await readValidatedBody(event, listItemClearCheckedSchema.parse)

  await ensureListExists(listId)

  const deleted = await db.delete(listItem).where(and(eq(listItem.listId, listId), eq(listItem.checked, true))).returning()
  return { removed: deleted.length }
})
