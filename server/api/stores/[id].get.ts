import { z } from 'zod'

const paramsSchema = z.object({ id: z.coerce.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { id } = await getValidatedRouterParams(event, paramsSchema.parse)

  const loaded = await loadFloorPlan(id)
  if (!loaded) {
    throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
  }

  return {
    id: loaded.store.id,
    name: loaded.store.name,
    ...loaded.plan,
  }
})
