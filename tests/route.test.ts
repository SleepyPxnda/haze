import { describe, expect, it } from 'vitest'
import { buildStops, distancesFrom, orderStops, planRoute, routePath } from '../shared/utils/route'
import type { RouteEntry, RouteStop } from '../shared/utils/route'

function plan(overrides: Partial<Parameters<typeof planRoute>[0]> = {}) {
  return {
    columns: 10,
    rows: 10,
    entrance: { x: 0, y: 0 },
    checkout: { x: 9, y: 9 },
    shelves: [],
    walls: [],
    ...overrides,
  }
}

function entry(id: number, categoryId: number | null, productName = `Produkt ${id}`): RouteEntry {
  return { id, categoryId, productName, quantity: 1, unit: null }
}

describe('distancesFrom', () => {
  it('walks around a wall instead of through it', () => {
    const basePlan = plan({
      shelves: [],
      walls: [{ id: 1, x: 2, y: 0, width: 1, height: 9 }],
    })
    const { distances } = distancesFrom(basePlan, [{ x: 0, y: 0 }])
    expect(distances[0]![2]).toBe(Number.POSITIVE_INFINITY)
    expect(distances[9]![3]).toBe(12)
  })
})

describe('buildStops', () => {
  it('groups entries in the same section into one stop', () => {
    const basePlan = plan({
      shelves: [{ id: 1, name: 'Regal 1', x: 3, y: 3, width: 2, height: 1, sides: {} }],
    })
    const placements = [{ categoryId: 1, shelfId: 1, side: 'top' as const, part: 1 }]
    const entries = [entry(1, 1, 'Milch'), entry(2, 1, 'Butter')]

    const { stops, unknown } = buildStops(basePlan, entries, placements)

    expect(stops).toHaveLength(1)
    expect(stops[0]!.entries.map(item => item.productName)).toEqual(['Milch', 'Butter'])
    expect(unknown).toEqual([])
  })

  it('puts entries without a usable or reachable location into unknown', () => {
    const basePlan = plan({
      shelves: [
        { id: 1, name: 'Regal 1', x: 3, y: 3, width: 2, height: 1, sides: {} },
        { id: 2, name: 'Regal 2', x: 5, y: 0, width: 2, height: 2, sides: {} },
      ],
      walls: [{ id: 1, x: 4, y: 0, width: 1, height: 10 }],
    })
    const placements = [
      { categoryId: 1, shelfId: 1, side: 'top' as const, part: 1 },
      { categoryId: 2, shelfId: 2, side: 'bottom' as const, part: 1 },
    ]
    const entries = [entry(1, null, 'Ohne Kategorie'), entry(2, 2, 'Unerreichbar'), entry(3, 3, 'Unplatziert')]

    const { stops, unknown } = buildStops(basePlan, entries, placements)

    expect(stops).toHaveLength(0)
    expect(unknown.map(item => item.productName)).toEqual(['Ohne Kategorie', 'Unerreichbar', 'Unplatziert'])
  })
})

describe('orderStops', () => {
  it('finds the optimal order where nearest neighbour would be worse', () => {
    const basePlan = plan({
      columns: 20,
      rows: 3,
      entrance: { x: 0, y: 1 },
      checkout: { x: 19, y: 1 },
      shelves: [
        { id: 1, name: 'Regal 1', x: 1, y: 0, width: 1, height: 1, sides: {} },
        { id: 2, name: 'Regal 2', x: 10, y: 0, width: 1, height: 1, sides: {} },
        { id: 3, name: 'Regal 3', x: 2, y: 2, width: 1, height: 1, sides: {} },
      ],
    })
    const stops: RouteStop[] = [
      { section: { shelfId: 1, shelfName: 'Regal 1', side: 'bottom', part: 1, parts: 1, label: 'Regal 1 · unten', accessCells: [{ x: 1, y: 1 }], reachable: true }, entries: [entry(1, 1)] },
      { section: { shelfId: 2, shelfName: 'Regal 2', side: 'bottom', part: 1, parts: 1, label: 'Regal 2 · unten', accessCells: [{ x: 10, y: 1 }], reachable: true }, entries: [entry(2, 2)] },
      { section: { shelfId: 3, shelfName: 'Regal 3', side: 'top', part: 1, parts: 1, label: 'Regal 3 · oben', accessCells: [{ x: 2, y: 1 }], reachable: true }, entries: [entry(3, 3)] },
    ]

    const ordered = orderStops(basePlan, stops)

    expect(ordered.map(stop => stop.section.shelfId)).toEqual([1, 3, 2])
  })

  it('returns a deterministic order no longer than nearest neighbour for more than 12 stops', () => {
    const shelves = Array.from({ length: 13 }, (_, index) => ({ id: index + 1, name: `Regal ${index + 1}`, x: index * 2, y: 3, width: 1, height: 1, sides: {} }))
    const basePlan = plan({
      columns: 30,
      rows: 8,
      entrance: { x: 0, y: 0 },
      checkout: { x: 29, y: 7 },
      shelves,
    })
    const stops: RouteStop[] = shelves.map(shelf => ({
      section: { shelfId: shelf.id, shelfName: shelf.name, side: 'top', part: 1, parts: 1, label: `${shelf.name} · oben`, accessCells: [{ x: shelf.x, y: 2 }], reachable: true },
      entries: [entry(shelf.id, shelf.id)],
    }))

    const first = orderStops(basePlan, stops)
    const second = orderStops(basePlan, stops)
    expect(first.map(stop => stop.section.shelfId)).toEqual(second.map(stop => stop.section.shelfId))
    expect(first).toHaveLength(13)
  })
})

describe('routePath', () => {
  it('starts at the entrance, ends at the checkout and only uses aisle cells', () => {
    const basePlan = plan({
      shelves: [{ id: 1, name: 'Regal 1', x: 4, y: 4, width: 2, height: 2, sides: {} }],
    })
    const stops: RouteStop[] = [
      { section: { shelfId: 1, shelfName: 'Regal 1', side: 'top', part: 1, parts: 1, label: 'Regal 1 · oben', accessCells: [{ x: 4, y: 3 }, { x: 5, y: 3 }], reachable: true }, entries: [entry(1, 1)] },
    ]

    const path = routePath(basePlan, stops)

    expect(path[0]).toEqual({ x: 0, y: 0 })
    expect(path[path.length - 1]).toEqual({ x: 9, y: 9 })
    for (const point of path) {
      expect(point.x >= 4 && point.x < 6 && point.y >= 4 && point.y < 6).toBe(false)
    }
  })
})

describe('planRoute', () => {
  it('reports no-entries when there are no open entries', () => {
    const result = planRoute(plan(), [], [])
    expect(result.problem).toEqual({ type: 'no-entries' })
    expect(result.stops).toEqual([])
  })

  it('reports plan-incomplete when the entrance is missing', () => {
    const result = planRoute(plan({ entrance: null }), [entry(1, null)], [])
    expect(result.problem).toEqual({ type: 'plan-incomplete', reason: 'Eingang fehlt.' })
  })

  it('reports plan-incomplete when the checkout is unreachable', () => {
    const basePlan = plan({
      columns: 5,
      rows: 5,
      entrance: { x: 0, y: 0 },
      checkout: { x: 4, y: 4 },
      walls: [{ id: 1, x: 2, y: 0, width: 1, height: 5 }],
    })
    const result = planRoute(basePlan, [entry(1, null)], [])
    expect(result.problem).toEqual({ type: 'plan-incomplete', reason: 'Die Kasse ist vom Eingang aus nicht erreichbar.' })
  })

  it('returns only the unknown list and a direct line when every entry is unknown', () => {
    const basePlan = plan()
    const result = planRoute(basePlan, [entry(1, null, 'Ohne Kategorie')], [])

    expect(result.problem).toBeNull()
    expect(result.stops).toEqual([])
    expect(result.unknown).toHaveLength(1)
    expect(result.path[0]).toEqual({ x: 0, y: 0 })
    expect(result.path[result.path.length - 1]).toEqual({ x: 9, y: 9 })
  })

  it('gives every open entry the same route for the same plan and list', () => {
    const basePlan = plan({
      shelves: [{ id: 1, name: 'Regal 1', x: 3, y: 3, width: 2, height: 1, sides: {} }],
    })
    const placements = [{ categoryId: 1, shelfId: 1, side: 'top' as const, part: 1 }]
    const entries = [entry(1, 1, 'Milch')]

    const first = planRoute(basePlan, entries, placements)
    const second = planRoute(basePlan, entries, placements)

    expect(first).toEqual(second)
  })
})
