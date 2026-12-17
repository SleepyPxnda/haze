import { describe, expect, it } from 'vitest'
import { locateProduct } from '../shared/utils/location'

describe('locateProduct', () => {
  const plan = {
    columns: 10,
    rows: 10,
    entrance: { x: 0, y: 0 },
    checkout: null,
    shelves: [{ id: 1, name: 'Regal 1', x: 3, y: 3, width: 2, height: 2, sides: {} }],
    walls: [],
  }

  it('returns the section of the product place in the store', () => {
    const places = [{ productId: 1, shelfId: 1, side: 'top' as const, part: 1 }]
    const section = locateProduct(1, plan, places)
    expect(section?.shelfId).toBe(1)
    expect(section?.side).toBe('top')
  })

  it('returns null when the product has no place in this store', () => {
    expect(locateProduct(1, plan, [])).toBeNull()
  })

  it('returns null for a different product than the one placed', () => {
    const places = [{ productId: 1, shelfId: 1, side: 'top' as const, part: 1 }]
    expect(locateProduct(2, plan, places)).toBeNull()
  })
})
