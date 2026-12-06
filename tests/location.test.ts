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
  const placements = [{ categoryId: 1, shelfId: 1, side: 'top' as const, part: 1 }]

  it('returns the section of the product category placed in the store', () => {
    const section = locateProduct({ id: 1, categoryId: 1 }, plan, placements)
    expect(section?.shelfId).toBe(1)
    expect(section?.side).toBe('top')
  })

  it('returns null for a product without a category', () => {
    expect(locateProduct({ id: 1, categoryId: null }, plan, placements)).toBeNull()
  })

  it('returns null when the category is not placed in this store', () => {
    expect(locateProduct({ id: 1, categoryId: 2 }, plan, placements)).toBeNull()
  })

  it('returns the exception section even when it differs from the category placement', () => {
    const overrides = [{ productId: 1, shelfId: 1, side: 'left' as const, part: 1 }]
    const section = locateProduct({ id: 1, categoryId: 1 }, plan, placements, overrides)
    expect(section?.side).toBe('left')
  })

  it('returns the exception section for a product without a category', () => {
    const overrides = [{ productId: 1, shelfId: 1, side: 'left' as const, part: 1 }]
    const section = locateProduct({ id: 1, categoryId: null }, plan, placements, overrides)
    expect(section?.side).toBe('left')
  })

  it('returns null when neither an exception nor a category placement exists', () => {
    expect(locateProduct({ id: 2, categoryId: null }, plan, placements, [])).toBeNull()
  })
})
