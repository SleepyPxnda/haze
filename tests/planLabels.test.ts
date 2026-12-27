import { describe, expect, it } from 'vitest'
import { fitLabel, productCountByShelf, shelfInfoLine, shelfLabel, spreadMarkers } from '../shared/utils/planLabels'

describe('shelfLabel', () => {
  it('shows only the name when the shelf counts no products', () => {
    expect(shelfLabel('Kühlregal', 0, 200, 6)).toEqual({ name: 'Kühlregal', count: '' })
  })

  it('shows the name and the count when both fit', () => {
    expect(shelfLabel('Kühlregal', 5, 200, 6)).toEqual({ name: 'Kühlregal', count: '(5)' })
  })

  it('shortens the name and keeps the count when space is tight', () => {
    expect(shelfLabel('Kühlregal', 12, 60, 6)).toEqual({ name: 'Kühl…', count: '(12)' })
  })

  it('shows only the count when no character of the name fits next to it', () => {
    expect(shelfLabel('Kühlregal', 5, 24, 6)).toEqual({ name: '', count: '(5)' })
  })

  it('never shows a cut count', () => {
    expect(shelfLabel('Kühlregal', 5, 12, 6)).toEqual({ name: 'K…', count: '' })
  })
})

describe('productCountByShelf', () => {
  const places = [
    { productId: 1, shelfId: 10 },
    { productId: 2, shelfId: 10 },
    { productId: 3, shelfId: 20 },
  ]

  it('counts every placed product per shelf', () => {
    expect(productCountByShelf(places)).toEqual(new Map([[10, 2], [20, 1]]))
  })

  it('counts only the given products and leaves out shelves without any', () => {
    expect(productCountByShelf(places, new Set([2, 99]))).toEqual(new Map([[10, 1]]))
  })
})

describe('fitLabel', () => {
  it('returns the text unchanged when it fits', () => {
    expect(fitLabel('Käse', 100, 6)).toBe('Käse')
  })

  it('shortens with an ellipsis when it does not fit', () => {
    expect(fitLabel('Backwaren', 30, 6)).toBe('Back…')
  })

  it('returns a single ellipsis when even one character does not fit', () => {
    expect(fitLabel('Backwaren', 4, 6)).toBe('…')
  })

  it('fits more characters at the same text when the available length grows', () => {
    const short = fitLabel('Getränke', 24, 6)
    const long = fitLabel('Getränke', 48, 6)
    expect(short.length).toBeLessThan(long.length)
    expect(long).toBe('Getränke')
  })
})

describe('spreadMarkers', () => {
  it('leaves markers untouched when they are far enough apart', () => {
    const markers = [{ x: 0, y: 0 }, { x: 100, y: 0 }]
    expect(spreadMarkers(markers, 20)).toEqual([
      { x: 0, y: 0, anchorX: 0, anchorY: 0 },
      { x: 100, y: 0, anchorX: 100, anchorY: 0 },
    ])
  })

  it('spreads two coincident markers keeping their order and a minimum distance', () => {
    const markers = [{ x: 50, y: 50 }, { x: 50, y: 50 }]
    const spread = spreadMarkers(markers, 20)
    expect(spread[0]?.x).toBeLessThan(spread[1]?.x ?? 0)
    expect(Math.hypot((spread[1]?.x ?? 0) - (spread[0]?.x ?? 0), (spread[1]?.y ?? 0) - (spread[0]?.y ?? 0))).toBeGreaterThanOrEqual(20)
    expect(spread[0]?.anchorX).toBe(50)
    expect(spread[1]?.anchorX).toBe(50)
  })

  it('spreads three coincident markers keeping their order and minimum distances', () => {
    const markers = [{ x: 10, y: 10 }, { x: 10, y: 10 }, { x: 10, y: 10 }]
    const spread = spreadMarkers(markers, 16)
    expect(spread.map(marker => marker.x)).toEqual([...spread.map(marker => marker.x)].sort((first, second) => first - second))
    expect((spread[1]?.x ?? 0) - (spread[0]?.x ?? 0)).toBeGreaterThanOrEqual(16)
    expect((spread[2]?.x ?? 0) - (spread[1]?.x ?? 0)).toBeGreaterThanOrEqual(16)
  })

  it('spreads top to bottom when the markers sit in a vertical aisle', () => {
    const markers = [{ x: 30, y: 40, axis: 'y' as const }, { x: 30, y: 40, axis: 'y' as const }]
    const spread = spreadMarkers(markers, 20)
    expect(spread[0]?.x).toBe(30)
    expect(spread[1]?.x).toBe(30)
    expect((spread[1]?.y ?? 0) - (spread[0]?.y ?? 0)).toBeGreaterThanOrEqual(20)
  })
})

describe('shelfInfoLine', () => {
  it('returns just the shelf name when no section has products', () => {
    expect(shelfInfoLine('Regal 1', [{ side: 'top', part: 1, parts: 1, productNames: [] }])).toBe('Regal 1')
  })

  it('lists every section with products, with the shelf name once', () => {
    const sections = [
      { side: 'top' as const, part: 1, parts: 1, productNames: ['Käse', 'Joghurt'] },
      { side: 'bottom' as const, part: 2, parts: 2, productNames: ['Butter'] },
    ]
    expect(shelfInfoLine('Regal 1', sections)).toBe('Regal 1: oben – Joghurt, Käse; unten, 2. Teil – Butter')
  })
})
