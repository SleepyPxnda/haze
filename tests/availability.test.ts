import { describe, expect, it } from 'vitest'
import { alternativeStores, isAvailable } from '../shared/utils/availability'

describe('isAvailable', () => {
  it('is available everywhere without marks', () => {
    expect(isAvailable({ id: 1, unavailableStoreIds: [] }, 1)).toBe(true)
  })

  it('is unavailable in a store it is marked for', () => {
    expect(isAvailable({ id: 1, unavailableStoreIds: [1] }, 1)).toBe(false)
  })

  it('is available in a store it is not marked for', () => {
    expect(isAvailable({ id: 1, unavailableStoreIds: [2] }, 1)).toBe(true)
  })
})

describe('alternativeStores', () => {
  const stores = [
    { id: 1, name: 'Edeka Mitte' },
    { id: 2, name: 'Rewe Süd' },
    { id: 3, name: 'Aldi Nord' },
  ]

  it('returns nothing when none of the entries are unavailable here', () => {
    const products = [{ id: 1, unavailableStoreIds: [] }]
    expect(alternativeStores([{ productId: 1 }], products, stores, 1)).toEqual([])
  })

  it('prefers a single store covering every unavailable entry', () => {
    const products = [
      { id: 1, unavailableStoreIds: [1] },
      { id: 2, unavailableStoreIds: [1, 3] },
    ]
    const result = alternativeStores([{ productId: 1 }, { productId: 2 }], products, stores, 1)
    expect(result.map(store => store.id)).toEqual([2])
  })

  it('falls back to every store with at least one of the entries when none covers all', () => {
    const products = [
      { id: 1, unavailableStoreIds: [1, 2] },
      { id: 2, unavailableStoreIds: [1, 3] },
    ]
    const result = alternativeStores([{ productId: 1 }, { productId: 2 }], products, stores, 1)
    expect(result.map(store => store.id).sort()).toEqual([2, 3])
  })

  it('excludes the selected store itself from the result', () => {
    const products = [{ id: 1, unavailableStoreIds: [1] }]
    const result = alternativeStores([{ productId: 1 }], products, stores, 1)
    expect(result.some(store => store.id === 1)).toBe(false)
  })
})
