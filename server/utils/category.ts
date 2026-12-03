import { z } from 'zod'
import { normalizeName } from '#shared/utils/names'

export const categorySchema = z.object({
  name: z.string().trim().min(1).transform(normalizeName),
})

export type CategoryInput = z.infer<typeof categorySchema>
