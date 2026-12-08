import { asc, eq } from 'drizzle-orm'
import { isSkippedToday, localDate } from '#shared/utils/listItem'
import { db } from '../../db'
import { category, listItem, product } from '../../db/schema'
import { ensureListExists } from '../../utils/shoppingList'

export default defineEventHandler(async (event) => {
  const { list } = await getValidatedQuery(event, listItemQuerySchema.parse)

  await ensureListExists(list)

  const rows = await db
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
    .where(eq(listItem.listId, list))
    .orderBy(asc(listItem.createdAt))

  const today = localDate(new Date())
  return rows.map(row => ({ ...row, skippedToday: isSkippedToday(row.skippedOn, today) }))
})
