import { z } from 'zod'
import { normalizeName } from '#shared/utils/names'
import { productIconKeys } from '#shared/utils/productIcons'
import { db } from '../db'
import { product } from '../db/schema'

export const productSchema = z.object({
  name: z.string().trim().min(1).transform(normalizeName),
  icon: z.enum(productIconKeys).nullable().optional(),
})

export type ProductInput = z.infer<typeof productSchema>

export const productUnavailableSchema = z.object({
  storeIds: z.array(z.number().int().positive()),
})

export type ProductUnavailableInput = z.infer<typeof productUnavailableSchema>

export async function loadProductNames(): Promise<string[]> {
  const rows = await db.select({ name: product.name }).from(product)
  return rows.map(row => row.name).sort((first, second) => first.localeCompare(second, 'de', { sensitivity: 'base' }))
}
