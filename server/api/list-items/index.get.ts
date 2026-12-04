import { asc, eq } from 'drizzle-orm'
import { db } from '../../db'
import { category, listItem, product } from '../../db/schema'

export default defineEventHandler(async () => {
  return await db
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
    .orderBy(asc(listItem.createdAt))
})
