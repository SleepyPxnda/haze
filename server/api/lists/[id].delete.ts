import { z } from 'zod'
import { deleteListWithItems } from '../../utils/shoppingList'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, paramsSchema.parse)

  await deleteListWithItems(id)
  return { ok: true }
})
