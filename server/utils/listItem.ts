import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db'
import { category, listItem, product } from '../db/schema'

export const listItemCreateSchema = z.object({
  text: z.string().trim().min(1),
  categoryId: z.number().int().positive().nullable().optional(),
})

export const listItemUpdateSchema = z.object({
  checked: z.boolean(),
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
    })
    .from(listItem)
    .innerJoin(product, eq(listItem.productId, product.id))
    .leftJoin(category, eq(product.categoryId, category.id))
    .where(eq(listItem.id, id))
  return row
}
