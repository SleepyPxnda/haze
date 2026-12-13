import { describe, expect, it } from 'vitest'
import { fitLabel, sectionLabelText, shelfInfoLine, spreadMarkers } from '../shared/utils/planLabels'

describe('sectionLabelText', () => {
  it('returns an empty string for no categories', () => {
    expect(sectionLabelText([])).toBe('')
  })

  it('returns the single category name', () => {
    expect(sectionLabelText(['Käse'])).toBe('Käse')
  })

  it('returns the alphabetically first category plus the rest count', () => {
    expect(sectionLabelText(['Joghurt', 'Käse', 'Butter'])).toBe('Butter +2')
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
  it('returns just the shelf name when no section has categories', () => {
    expect(shelfInfoLine('Regal 1', [{ side: 'top', part: 1, parts: 1, categoryNames: [] }])).toBe('Regal 1')
  })

  it('lists every section with categories, with the shelf name once', () => {
    const sections = [
      { side: 'top' as const, part: 1, parts: 1, categoryNames: ['Käse', 'Joghurt'] },
      { side: 'bottom' as const, part: 2, parts: 2, categoryNames: ['Butter'] },
    ]
    expect(shelfInfoLine('Regal 1', sections)).toBe('Regal 1: oben – Joghurt, Käse; unten, 2. Teil – Butter')
  })
})
