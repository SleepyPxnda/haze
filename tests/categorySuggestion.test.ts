import { describe, expect, it } from 'vitest'
import { suggestCategory } from '../shared/utils/categorySuggestion'

describe('suggestCategory', () => {
  const products = [
    { name: 'Milch', categoryId: 1 },
    { name: 'Bio Milch', categoryId: 1 },
    { name: 'Käse', categoryId: 2 },
  ]

  it('matches a name that ends with an existing product name', () => {
    expect(suggestCategory('Vollmilch', products)).toBe(1)
  })

  it('matches a name that contains an existing product name as a whole word', () => {
    expect(suggestCategory('Bio Milch', products)).toBe(1)
  })

  it('prefers the longest match', () => {
    const withLongerMatch = [
      { name: 'Milch', categoryId: 1 },
      { name: 'Frische Bio Milch', categoryId: 5 },
    ]
    expect(suggestCategory('Extra Frische Bio Milch', withLongerMatch)).toBe(5)
  })

  it('returns null without a match', () => {
    expect(suggestCategory('Brot', products)).toBeNull()
  })

  it('ignores products without a category', () => {
    const withoutCategory = [{ name: 'Milch', categoryId: null }]
    expect(suggestCategory('Vollmilch', withoutCategory)).toBeNull()
  })
})
