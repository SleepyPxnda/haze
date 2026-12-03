import { z } from 'zod'
import { normalizeName } from '#shared/utils/names'

export const storeSchema = z.object({
  name: z.string().trim().min(1).transform(normalizeName),
})

export type StoreInput = z.infer<typeof storeSchema>
