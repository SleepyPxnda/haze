import { eq } from 'drizzle-orm'
import { parseQuickInput } from '#shared/utils/quickInput'
import { sameName } from '#shared/utils/names'
import { db } from '../../db'
import { category, product } from '../../db/schema'

export default defineEventHandler(async (event) => {
  const { listId, text, categoryId } = await readValidatedBody(event, listItemCreateSchema.parse)

  await ensureListExists(listId)

  const parsed = parseQuickInput(text)
  if (!parsed) {
    throw createError({ statusCode: 400, statusMessage: 'Bitte einen Produktnamen eingeben.' })
  }

  const existingProducts = await db.select({ id: product.id, name: product.name }).from(product)
  const matchedProduct = existingProducts.find(row => sameName(row.name, parsed.name))

  let productId: number
  if (matchedProduct) {
    productId = matchedProduct.id
  }
  else {
    if (categoryId === undefined) {
      throw createError({ statusCode: 400, statusMessage: 'Bitte eine Kategorie wählen.' })
    }
    if (categoryId !== null) {
      const [existingCategory] = await db.select({ id: category.id }).from(category).where(eq(category.id, categoryId))
      if (!existingCategory) {
        throw createError({ statusCode: 400, statusMessage: 'Diese Kategorie gibt es nicht.' })
      }
    }
    const [createdProduct] = await db.insert(product).values({ name: parsed.name, categoryId }).returning()
    productId = createdProduct!.id
  }

  const savedItemId = await addToList(listId, productId, { quantity: parsed.quantity, unit: parsed.unit })

  return await loadListItem(savedItemId)
})
