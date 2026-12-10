export interface AvailabilityProduct {
  id: number
  unavailableStoreIds: number[]
}

export interface AvailabilityEntry {
  productId: number
}

export interface AvailabilityStore {
  id: number
  name: string
}

export function isAvailable(product: AvailabilityProduct, storeId: number): boolean {
  return !product.unavailableStoreIds.includes(storeId)
}

export function isUnavailableEverywhere(product: AvailabilityProduct, stores: AvailabilityStore[]): boolean {
  return stores.length > 0 && stores.every(store => !isAvailable(product, store.id))
}

export function alternativeStores(
  entries: AvailabilityEntry[],
  products: AvailabilityProduct[],
  stores: AvailabilityStore[],
  storeId: number,
): AvailabilityStore[] {
  const productsById = new Map(products.map(product => [product.id, product]))

  const unavailableEntries = entries.filter((entry) => {
    const product = productsById.get(entry.productId)
    return product !== undefined && !isAvailable(product, storeId)
  })
  if (unavailableEntries.length === 0) return []

  const candidateStores = stores.filter(store => store.id !== storeId)

  const coveringAll = candidateStores.filter(store =>
    unavailableEntries.every((entry) => {
      const product = productsById.get(entry.productId)
      return product !== undefined && isAvailable(product, store.id)
    }),
  )
  if (coveringAll.length > 0) return coveringAll

  return candidateStores.filter(store =>
    unavailableEntries.some((entry) => {
      const product = productsById.get(entry.productId)
      return product !== undefined && isAvailable(product, store.id)
    }),
  )
}
