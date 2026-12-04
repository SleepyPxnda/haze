import { eq } from 'drizzle-orm'
import { db } from '../../db'
import { listItem } from '../../db/schema'

export default defineEventHandler(async () => {
  const deleted = await db.delete(listItem).where(eq(listItem.checked, true)).returning()
  return { removed: deleted.length }
})
