import { eq } from 'drizzle-orm'
import type { Unit } from '#shared/utils/quickInput'
import { parseQuickInput } from '#shared/utils/quickInput'
import { sameName } from '#shared/utils/names'
import { db } from '../../db'
import { category, product } from '../../db/schema'

export default defineEventHandler(async (event) => {
  const input = await readValidatedBody(event, listItemCreateSchema.parse)

  await ensureListExists(input.listId)

  let productId: number
  let quantity: number
  let unit: Unit | null

  if ('productId' in input) {
    const [existingProduct] = await db.select({ id: product.id }).from(product).where(eq(product.id, input.productId))
    if (!existingProduct) {
      throw createError({ statusCode: 404, statusMessage: 'Produkt nicht gefunden.' })
    }
    productId = existingProduct.id
    quantity = input.quantity ?? 1
    unit = input.unit ?? null
  }
  else {
    const parsed = parseQuickInput(input.text)
    if (!parsed) {
      throw createError({ statusCode: 400, statusMessage: 'Bitte einen Produktnamen eingeben.' })
    }
    quantity = parsed.quantity
    unit = parsed.unit

    const existingProducts = await db.select({ id: product.id, name: product.name }).from(product)
    const matchedProduct = existingProducts.find(row => sameName(row.name, parsed.name))

    if (matchedProduct) {
      productId = matchedProduct.id
    }
    else {
      if (input.categoryId === undefined) {
        throw createError({ statusCode: 400, statusMessage: 'Bitte eine Kategorie wählen.' })
      }
      if (input.categoryId !== null) {
        const [existingCategory] = await db.select({ id: category.id }).from(category).where(eq(category.id, input.categoryId))
        if (!existingCategory) {
          throw createError({ statusCode: 400, statusMessage: 'Diese Kategorie gibt es nicht.' })
        }
      }
      const [createdProduct] = await db.insert(product).values({ name: parsed.name, categoryId: input.categoryId }).returning()
      productId = createdProduct!.id
    }
  }

  const savedItemId = await addToList(input.listId, productId, { quantity, unit })

  return await loadListItem(savedItemId)
})
