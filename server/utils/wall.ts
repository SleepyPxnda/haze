import { z } from 'zod'

export const wallCreateSchema = z.object({
  storeId: z.number().int().positive(),
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  width: z.number().int().min(1),
  height: z.number().int().min(1),
})

export type WallCreateInput = z.infer<typeof wallCreateSchema>

export const wallUpdateSchema = z.object({
  x: z.number().int().min(0).optional(),
  y: z.number().int().min(0).optional(),
  width: z.number().int().min(1).optional(),
  height: z.number().int().min(1).optional(),
})

export type WallUpdateInput = z.infer<typeof wallUpdateSchema>
