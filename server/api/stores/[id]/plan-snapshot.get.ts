import { z } from 'zod'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, paramsSchema.parse)

  const snapshot = await getPlanSnapshot(id)
  if (!snapshot) {
    throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
  }

  return snapshot
})
