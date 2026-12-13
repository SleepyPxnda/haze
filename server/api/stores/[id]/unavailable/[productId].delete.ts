import { z } from 'zod'

const paramsSchema = z.object({ id: z.coerce.number().int().positive(), productId: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id, productId } = await getValidatedRouterParams(event, paramsSchema.parse)

  const deleted = await unmarkUnavailableInStore(id, productId)
  if (!deleted) {
    throw createError({ statusCode: 404, statusMessage: 'Markierung nicht gefunden.' })
  }
  return { ok: true }
})
