import { z } from 'zod'
import { removeProductPlace } from '../../../../utils/productPlace'

const paramsSchema = z.object({ id: z.coerce.number().int().positive(), productId: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id, productId } = await getValidatedRouterParams(event, paramsSchema.parse)

  const deleted = await removeProductPlace(id, productId)
  if (!deleted) {
    throw createError({ statusCode: 404, statusMessage: 'Platz nicht gefunden.' })
  }
  return { ok: true }
})
