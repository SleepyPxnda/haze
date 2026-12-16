import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { isSkippedToday, localDate } from '#shared/utils/listItem'
import { mergeQuantity, type Unit } from '#shared/utils/quickInput'
import { db } from '../db'
import { category, listItem, product } from '../db/schema'

export const listItemCreateSchema = z.union([
  z.object({
    listId: z.number().int().positive(),
    productId: z.number().int().positive(),
    quantity: z.number().positive().optional(),
    unit: z.enum(['g', 'kg', 'ml', 'l', 'pack']).nullable().optional(),
  }),
  z.object({
    listId: z.number().int().positive(),
    text: z.string().trim().min(1),
    categoryId: z.number().int().positive().nullable().optional(),
  }),
])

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

export const listItemRestoreSchema = z.object({
  listId: z.number().int().positive(),
  productId: z.number().int().positive(),
  quantity: z.number().positive(),
  unit: z.enum(['g', 'kg', 'ml', 'l', 'pack']).nullable(),
  checked: z.boolean(),
  checkedAt: z.iso.datetime().nullable(),
  skippedOn: z.iso.date().nullable(),
  createdAt: z.iso.datetime(),
})

export async function addToList(listId: number, productId: number, incoming: { quantity: number, unit: Unit | null }): Promise<number> {
  const [existingItem] = await db.select().from(listItem).where(and(eq(listItem.listId, listId), eq(listItem.productId, productId)))

  if (existingItem) {
    const merged = mergeQuantity(
      { quantity: existingItem.quantity, unit: existingItem.unit, checked: existingItem.checked },
      incoming,
    )
    const [updated] = await db.update(listItem).set({
      quantity: merged.quantity,
      unit: merged.unit,
      checked: merged.checked,
      checkedAt: merged.checked ? existingItem.checkedAt : null,
    }).where(eq(listItem.id, existingItem.id)).returning()
    return updated!.id
  }

  const [created] = await db.insert(listItem).values({
    listId,
    productId,
    quantity: incoming.quantity,
    unit: incoming.unit,
  }).returning()
  return created!.id
}

export async function restoreListItem(data: z.infer<typeof listItemRestoreSchema>): Promise<number> {
  const [existing] = await db.select({ id: listItem.id }).from(listItem).where(and(eq(listItem.listId, data.listId), eq(listItem.productId, data.productId)))
  if (existing) {
    throw createError({ statusCode: 409, statusMessage: 'Dieser Eintrag ist schon wieder auf der Liste.' })
  }
  const [created] = await db.insert(listItem).values({
    listId: data.listId,
    productId: data.productId,
    quantity: data.quantity,
    unit: data.unit,
    checked: data.checked,
    checkedAt: data.checkedAt,
    skippedOn: data.skippedOn,
    createdAt: data.createdAt,
  }).returning()
  return created!.id
}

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
