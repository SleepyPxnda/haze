import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { isSkippedToday, localDate } from '#shared/utils/listItem'
import { db } from '../db'
import { category, listItem, product } from '../db/schema'

export const listItemCreateSchema = z.object({
  listId: z.number().int().positive(),
  text: z.string().trim().min(1),
  categoryId: z.number().int().positive().nullable().optional(),
})

export const listItemQuerySchema = z.object({
  list: z.coerce.number().int().positive(),
})

export const listItemClearCheckedSchema = z.object({
  listId: z.number().int().positive(),
})

export const listItemUpdateSchema = z.object({
  checked: z.boolean().optional(),
  skipped: z.boolean().optional(),
}).refine(data => data.checked !== undefined || data.skipped !== undefined, {
  message: 'Mindestens ein Feld erforderlich.',
})

export async function loadListItem(id: number) {
  const [row] = await db
    .select({
      id: listItem.id,
      productId: listItem.productId,
      productName: product.name,
      categoryId: product.categoryId,
      categoryName: category.name,
      quantity: listItem.quantity,
      unit: listItem.unit,
      checked: listItem.checked,
      createdAt: listItem.createdAt,
      checkedAt: listItem.checkedAt,
      skippedOn: listItem.skippedOn,
    })
    .from(listItem)
    .innerJoin(product, eq(listItem.productId, product.id))
    .leftJoin(category, eq(product.categoryId, category.id))
    .where(eq(listItem.id, id))
  if (!row) return row
  return { ...row, skippedToday: isSkippedToday(row.skippedOn, localDate(new Date())) }
}
