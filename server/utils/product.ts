import { z } from 'zod'
import { normalizeName } from '#shared/utils/names'

export const productSchema = z.object({
  name: z.string().trim().min(1).transform(normalizeName),
  categoryId: z.number().int().positive().nullable().optional(),
})

export type ProductInput = z.infer<typeof productSchema>

export const productUnavailableSchema = z.object({
  storeIds: z.array(z.number().int().positive()),
})

export type ProductUnavailableInput = z.infer<typeof productUnavailableSchema>
