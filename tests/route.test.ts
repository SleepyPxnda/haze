import { describe, expect, it } from 'vitest'
import { buildStops, distancesFrom, orderStops, planRoute, routePath } from '../shared/utils/route'
import type { Point } from '../shared/utils/floorPlan'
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

function corridorPlan(columns: number, entrance: Point, checkout: Point, shelfXs: number[]) {
  return plan({
    columns,
    rows: 2,
    entrance,
    checkout,
    shelves: shelfXs.map((x, index) => ({ id: index + 1, name: `Regal ${index + 1}`, x, y: 0, width: 1, height: 1, sides: {} })),
  })
}

function corridorStop(shelfId: number, x: number): RouteStop {
  return {
    section: { shelfId, shelfName: `Regal ${shelfId}`, side: 'bottom', part: 1, parts: 1, label: `Regal ${shelfId} · unten`, accessCells: [{ x, y: 1 }], reachable: true },
    entries: [entry(shelfId, shelfId)],
  }
}

function walkedLength(path: Point[]): number {
  let length = 0
  for (let index = 1; index < path.length; index++) {
    length += Math.abs(path[index]!.x - path[index - 1]!.x) + Math.abs(path[index]!.y - path[index - 1]!.y)
  }
  return length
}

function nearestNeighbour(basePlan: ReturnType<typeof plan>, stops: RouteStop[]): RouteStop[] {
  const remaining = stops.slice()
  const order: RouteStop[] = []
  let current = basePlan.entrance!
  while (remaining.length > 0) {
    const { distances } = distancesFrom(basePlan, [current])
    remaining.sort((first, second) => distances[first.section.accessCells[0]!.y]![first.section.accessCells[0]!.x]! - distances[second.section.accessCells[0]!.y]![second.section.accessCells[0]!.x]!)
    const next = remaining.shift()!
    order.push(next)
    current = next.section.accessCells[0]!
  }
  return order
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
    const shelfXs = [8, 13, 0]
    const basePlan = corridorPlan(21, { x: 10, y: 1 }, { x: 20, y: 1 }, shelfXs)
    const stops = shelfXs.map((x, index) => corridorStop(index + 1, x))

    const ordered = orderStops(basePlan, stops)

    expect(ordered.map(stop => stop.section.accessCells[0]!.x).at(-1)).toBe(13)
    expect(walkedLength(routePath(basePlan, ordered))).toBe(30)
    expect(walkedLength(routePath(basePlan, nearestNeighbour(basePlan, stops)))).toBe(40)
  })

  it('returns a deterministic order no longer than nearest neighbour for more than 12 stops', () => {
    const shelfXs = [18, 23, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    const basePlan = corridorPlan(40, { x: 20, y: 1 }, { x: 39, y: 1 }, shelfXs)
    const stops = shelfXs.map((x, index) => corridorStop(index + 1, x))

    const first = orderStops(basePlan, stops)
    const second = orderStops(basePlan, stops.slice().reverse())

    expect(first).toHaveLength(13)
    expect(first.map(stop => stop.section.shelfId)).toEqual(second.map(stop => stop.section.shelfId))
    const nearestNeighbourLength = walkedLength(routePath(basePlan, nearestNeighbour(basePlan, stops)))
    expect(nearestNeighbourLength).toBe(69)
    expect(walkedLength(routePath(basePlan, first))).toBeLessThanOrEqual(nearestNeighbourLength)
    expect(walkedLength(routePath(basePlan, first))).toBe(59)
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

  it('marks each stop at the access cell the route actually reaches', () => {
    const basePlan = plan({
      shelves: [{ id: 1, name: 'Regal 1', x: 3, y: 3, width: 4, height: 1, sides: {} }],
    })
    const placements = [{ categoryId: 1, shelfId: 1, side: 'top' as const, part: 1 }]

    const result = planRoute(basePlan, [entry(1, 1, 'Milch')], placements)

    expect(result.stops[0]!.arrival).toEqual({ x: 3, y: 2 })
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
