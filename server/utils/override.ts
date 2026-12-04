import { z } from 'zod'

export const overrideCreateSchema = z.object({
  storeId: z.number().int().positive(),
  productId: z.number().int().positive(),
  shelfId: z.number().int().positive(),
  side: z.enum(['top', 'bottom', 'left', 'right']),
  part: z.number().int().min(1),
})

export type OverrideCreateInput = z.infer<typeof overrideCreateSchema>
