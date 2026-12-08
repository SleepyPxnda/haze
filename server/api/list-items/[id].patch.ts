import { eq, type SQL, sql } from 'drizzle-orm'
import { z } from 'zod'
import { localDate } from '#shared/utils/listItem'
import { db } from '../../db'
import { listItem } from '../../db/schema'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

interface ListItemUpdates {
  checked?: boolean
  checkedAt?: SQL | null
  skippedOn?: string | null
}

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, paramsSchema.parse)
  const { checked, skipped } = await readValidatedBody(event, listItemUpdateSchema.parse)

  const updates: ListItemUpdates = {}
  if (checked !== undefined) {
    updates.checked = checked
    updates.checkedAt = checked ? sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))` : null
    if (checked) updates.skippedOn = null
  }
  if (skipped !== undefined) {
    updates.skippedOn = skipped ? localDate(new Date()) : null
  }

  const [updated] = await db.update(listItem).set(updates).where(eq(listItem.id, id)).returning()

  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: 'Eintrag nicht gefunden.' })
  }

  return await loadListItem(id)
})
