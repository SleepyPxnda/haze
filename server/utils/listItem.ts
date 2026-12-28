import { and, asc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { isSkippedToday, localDate } from '#shared/utils/listItem'
import { type AdditionProblem, planAdditions } from '#shared/utils/listItemAdditions'
import { mergeQuantity, type Unit } from '#shared/utils/quickInput'
import { db } from '../db'
import { listItem, product } from '../db/schema'
import { productSchema } from './product'
import { ensureListExists } from './shoppingList'

type ListDatabase = Pick<typeof db, 'select' | 'insert' | 'update'>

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

export const listItemAmountSchema = z.object({
  quantity: z.number().positive(),
  unit: z.enum(['g', 'kg', 'ml', 'l', 'pack']).nullable().describe('null means pieces'),
})

export const listItemAdditionSchema = z.object({
  name: productSchema.shape.name.describe('Product name, in the spelling of get_products if it exists'),
  quantity: z.number().positive().default(1),
  unit: z.enum(['g', 'kg', 'ml', 'l', 'pack']).nullable().default(null).describe('null means pieces'),
  createProduct: z.boolean().default(false).describe('Set to true only for a product that get_products does not contain'),
})

export async function addToList(listId: number, productId: number, incoming: { quantity: number, unit: Unit | null }, database: ListDatabase = db): Promise<number> {
  const [existingItem] = await database.select().from(listItem).where(and(eq(listItem.listId, listId), eq(listItem.productId, productId)))

  if (existingItem) {
    const merged = mergeQuantity(
      { quantity: existingItem.quantity, unit: existingItem.unit, checked: existingItem.checked },
      incoming,
    )
    const [updated] = await database.update(listItem).set({
      quantity: merged.quantity,
      unit: merged.unit,
      checked: merged.checked,
      checkedAt: merged.checked ? existingItem.checkedAt : null,
    }).where(eq(listItem.id, existingItem.id)).returning()
    return updated!.id
  }

  const [created] = await database.insert(listItem).values({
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

const listItemColumns = {
  id: listItem.id,
  productId: listItem.productId,
  productName: product.name,
  icon: product.icon,
  quantity: listItem.quantity,
  unit: listItem.unit,
  checked: listItem.checked,
  createdAt: listItem.createdAt,
  checkedAt: listItem.checkedAt,
  skippedOn: listItem.skippedOn,
}

export async function loadListItem(id: number) {
  const [row] = await db
    .select(listItemColumns)
    .from(listItem)
    .innerJoin(product, eq(listItem.productId, product.id))
    .where(eq(listItem.id, id))
  if (!row) return row
  return { ...row, skippedToday: isSkippedToday(row.skippedOn, localDate(new Date())) }
}

export async function loadListItems(listId: number) {
  const rows = await db
    .select(listItemColumns)
    .from(listItem)
    .innerJoin(product, eq(listItem.productId, product.id))
    .where(eq(listItem.listId, listId))
    .orderBy(asc(listItem.createdAt))

  const today = localDate(new Date())
  return rows.map(row => ({ ...row, skippedToday: isSkippedToday(row.skippedOn, today) }))
}

type LoadedListItems = Awaited<ReturnType<typeof loadListItems>>

export type AddListItemsResult
  = | { saved: false, problems: AdditionProblem[] }
    | { saved: true, createdProducts: string[], items: LoadedListItems }

export async function addListItems(listId: number, requests: z.infer<typeof listItemAdditionSchema>[]): Promise<AddListItemsResult> {
  await ensureListExists(listId)

  const outcome = await db.transaction(async (transaction) => {
    const products = await transaction.select({ id: product.id, name: product.name }).from(product)
    const entries = await transaction.select().from(listItem).where(eq(listItem.listId, listId))
    const { additions, problems } = planAdditions(requests, products, entries)

    const createdProducts: string[] = []
    const itemIds = new Set<number>()
    for (const { productId, name, quantity, unit } of additions) {
      const targetIds = productId === null
        ? await transaction.insert(product).values({ name }).returning({ id: product.id })
        : [{ id: productId }]
      if (productId === null) createdProducts.push(name)
      for (const target of targetIds) {
        itemIds.add(await addToList(listId, target.id, { quantity, unit }, transaction))
      }
    }
    return { problems, createdProducts, itemIds }
  })

  if (outcome.problems.length > 0) return { saved: false, problems: outcome.problems }

  const items = await loadListItems(listId)
  return { saved: true, createdProducts: outcome.createdProducts, items: items.filter(item => outcome.itemIds.has(item.id)) }
}

export async function setListItemAmount(id: number, amount: z.infer<typeof listItemAmountSchema>) {
  await db.update(listItem).set({ quantity: amount.quantity, unit: amount.unit }).where(eq(listItem.id, id))
  const updated = await loadListItem(id)
  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: 'Eintrag nicht gefunden.' })
  }
  return updated
}

export async function removeListItem(id: number): Promise<void> {
  const [deleted] = await db.delete(listItem).where(eq(listItem.id, id)).returning()
  if (!deleted) {
    throw createError({ statusCode: 404, statusMessage: 'Eintrag nicht gefunden.' })
  }
}
