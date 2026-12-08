import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { normalizeName, sameName } from '#shared/utils/names'
import { db } from '../db'
import { listItem, shoppingList } from '../db/schema'

export const shoppingListCreateSchema = z.object({
  name: z.string().trim().min(1, 'Bitte einen Namen eingeben.').max(40, 'Höchstens 40 Zeichen.').transform(normalizeName),
})

export const shoppingListUpdateSchema = z.object({
  name: z.string().trim().min(1, 'Bitte einen Namen eingeben.').max(40, 'Höchstens 40 Zeichen.').transform(normalizeName).optional(),
  lastStoreId: z.number().int().positive().nullable().optional(),
}).refine(data => data.name !== undefined || data.lastStoreId !== undefined, {
  message: 'Mindestens ein Feld erforderlich.',
})

export async function nameTaken(name: string, excludeId?: number) {
  const rows = await db.select({ id: shoppingList.id, name: shoppingList.name }).from(shoppingList)
  return rows.some(row => row.id !== excludeId && sameName(row.name, name))
}

export async function ensureListExists(id: number) {
  const [row] = await db.select({ id: shoppingList.id }).from(shoppingList).where(eq(shoppingList.id, id))
  if (!row) {
    throw createError({ statusCode: 404, statusMessage: 'Liste nicht gefunden.' })
  }
}

export async function loadListSummaries() {
  const lists = await db.select().from(shoppingList)
  const openCounts = await db
    .select({ listId: listItem.listId, id: listItem.id })
    .from(listItem)
    .where(eq(listItem.checked, false))

  return lists
    .map(row => ({
      id: row.id,
      name: row.name,
      lastStoreId: row.lastStoreId,
      openCount: openCounts.filter(item => item.listId === row.id).length,
    }))
    .sort((first, second) => first.name.localeCompare(second.name, 'de', { sensitivity: 'base' }))
}

export async function firstListByName() {
  const lists = await db.select({ id: shoppingList.id, name: shoppingList.name }).from(shoppingList)
  return lists.sort((first, second) => first.name.localeCompare(second.name, 'de', { sensitivity: 'base' }))[0] ?? null
}

export async function deleteListWithItems(id: number) {
  await ensureListExists(id)

  const lists = await db.select({ id: shoppingList.id }).from(shoppingList)
  if (lists.length <= 1) {
    throw createError({ statusCode: 409, statusMessage: 'Eine Liste bleibt immer.' })
  }

  await db.delete(shoppingList).where(eq(shoppingList.id, id))
}
