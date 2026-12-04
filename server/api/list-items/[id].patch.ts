import { eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../db'
import { listItem } from '../../db/schema'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, paramsSchema.parse)
  const { checked } = await readValidatedBody(event, listItemUpdateSchema.parse)

  const [updated] = await db.update(listItem).set({
    checked,
    checkedAt: checked ? sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))` : null,
  }).where(eq(listItem.id, id)).returning()

  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: 'Eintrag nicht gefunden.' })
  }

  return await loadListItem(id)
})
