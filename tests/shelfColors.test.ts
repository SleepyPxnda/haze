import { describe, expect, it } from 'vitest'
import type { ColorableShelf } from '../shared/utils/shelfColors'
import { assignShelfColors, shelfColors } from '../shared/utils/shelfColors'

function shelfRow(count: number, firstId = 1): ColorableShelf[] {
  return Array.from({ length: count }, (_, index) => ({ id: firstId + index, x: index * 3, y: 0, width: 2, height: 6 }))
}

function shelfGrid(columns: number, rows: number): ColorableShelf[] {
  return Array.from({ length: columns * rows }, (_, index) => ({
    id: index + 1,
    x: (index % columns) * 4,
    y: Math.floor(index / columns) * 8,
    width: 2,
    height: 6,
  }))
}

describe('assignShelfColors', () => {
  it('returns nothing for an empty plan', () => {
    expect(assignShelfColors([]).size).toBe(0)
  })

  it('gives the first eight shelves the palette in creation order', () => {
    expect([...assignShelfColors(shelfRow(8)).values()]).toEqual([...shelfColors])
  })

  it('follows the creation order, not the order of the array', () => {
    const shelves = shelfRow(12)
    const expected = assignShelfColors(shelves)
    const reversed = assignShelfColors([...shelves].reverse())
    for (const shelf of shelves) expect(reversed.get(shelf.id)).toBe(expected.get(shelf.id))
  })

  it('gives the ninth shelf the color whose nearest shelf is farthest away', () => {
    expect(assignShelfColors(shelfRow(9)).get(9)).toBe('blue')
    const nextToFirst = { id: 9, x: 0, y: 7, width: 2, height: 2 }
    expect(assignShelfColors([...shelfRow(8), nextToFirst]).get(9)).toBe('sand')
  })

  it('prefers the earlier color on a tie', () => {
    const stacked = Array.from({ length: 8 }, (_, index) => ({ id: index + 1, x: 0, y: 0, width: 2, height: 2 }))
    expect(assignShelfColors([...stacked, { id: 9, x: 10, y: 0, width: 2, height: 2 }]).get(9)).toBe('blue')
  })

  it('keeps the first eight colors when shelves move', () => {
    const shelves = shelfRow(8)
    const moved = shelves.map(shelf => ({ ...shelf, x: 40 - shelf.x, y: shelf.id }))
    expect(assignShelfColors(moved)).toEqual(assignShelfColors(shelves))
  })

  it('spreads equal colors in a store with more than 30 shelves', () => {
    const shelves = shelfGrid(9, 4)
    const colors = assignShelfColors(shelves)
    expect(new Set(colors.values()).size).toBe(8)
    for (const shelf of shelves) {
      const neighbours = shelves.filter(other => other.id !== shelf.id && Math.abs(other.x - shelf.x) <= 4 && Math.abs(other.y - shelf.y) <= 8)
      expect(neighbours.every(other => colors.get(other.id) !== colors.get(shelf.id))).toBe(true)
    }
  })
})
