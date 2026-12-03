import { z } from 'zod'
import { normalizeName } from '#shared/utils/names'

export const shelfCreateSchema = z.object({
  storeId: z.number().int().positive(),
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  width: z.number().int().min(1),
  height: z.number().int().min(1),
})

export type ShelfCreateInput = z.infer<typeof shelfCreateSchema>

export const shelfUpdateSchema = z.object({
  name: z.string().trim().min(1).transform(normalizeName).optional(),
  x: z.number().int().min(0).optional(),
  y: z.number().int().min(0).optional(),
  width: z.number().int().min(1).optional(),
  height: z.number().int().min(1).optional(),
})

export type ShelfUpdateInput = z.infer<typeof shelfUpdateSchema>

export const shelfSideSchema = z.object({
  side: z.enum(['top', 'bottom', 'left', 'right']),
  parts: z.number().int().min(1).max(4),
})

export type ShelfSideInput = z.infer<typeof shelfSideSchema>
