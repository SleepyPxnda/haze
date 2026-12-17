import { describe, expect, it } from 'vitest'
import { buildStops, distancesFrom, moveEntryToSection, newOpenEntries, orderStops, planRoute, routePath, routeProgress, splitPathAtStop, walkingOrder } from '../shared/utils/route'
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

function entry(id: number, productName = `Produkt ${id}`): RouteEntry {
  return { id, productName, quantity: 1, unit: null }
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
    entries: [entry(shelfId)],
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
    const places = [
      { productId: 1, shelfId: 1, side: 'top' as const, part: 1 },
      { productId: 2, shelfId: 1, side: 'top' as const, part: 1 },
    ]
    const entries = [entry(1, 'Milch'), entry(2, 'Butter')]

    const { stops, unknown } = buildStops(basePlan, entries, places)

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
    const places = [
      { productId: 2, shelfId: 2, side: 'bottom' as const, part: 1 },
    ]
    const entries = [entry(1, 'Ohne Platz hier'), entry(2, 'Unerreichbar'), entry(3, 'Unplatziert')]

    const { stops, unknown } = buildStops(basePlan, entries, places)

    expect(stops).toHaveLength(0)
    expect(unknown.map(item => item.productName)).toEqual(['Ohne Platz hier', 'Unerreichbar', 'Unplatziert'])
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
      { section: { shelfId: 1, shelfName: 'Regal 1', side: 'top', part: 1, parts: 1, label: 'Regal 1 · oben', accessCells: [{ x: 4, y: 3 }, { x: 5, y: 3 }], reachable: true }, entries: [entry(1)] },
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
    const result = planRoute(plan({ entrance: null }), [entry(1)], [])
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
    const result = planRoute(basePlan, [entry(1)], [])
    expect(result.problem).toEqual({ type: 'plan-incomplete', reason: 'Die Kasse ist vom Eingang aus nicht erreichbar.' })
  })

  it('returns only the unknown list and a direct line when every entry is unknown', () => {
    const basePlan = plan()
    const result = planRoute(basePlan, [entry(1, 'Ohne Platz')], [])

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
    const places = [{ productId: 1, shelfId: 1, side: 'top' as const, part: 1 }]

    const result = planRoute(basePlan, [entry(1, 'Milch')], places)

    expect(result.stops[0]!.arrival).toEqual({ x: 3, y: 2 })
  })

  it('gives every open entry the same route for the same plan and list', () => {
    const basePlan = plan({
      shelves: [{ id: 1, name: 'Regal 1', x: 3, y: 3, width: 2, height: 1, sides: {} }],
    })
    const places = [{ productId: 1, shelfId: 1, side: 'top' as const, part: 1 }]
    const entries = [entry(1, 'Milch')]

    const first = planRoute(basePlan, entries, places)
    const second = planRoute(basePlan, entries, places)

    expect(first).toEqual(second)
  })
})

function threeStopRoute() {
  const basePlan = plan({
    shelves: [
      { id: 1, name: 'Regal 1', x: 2, y: 3, width: 1, height: 1, sides: {} },
      { id: 2, name: 'Regal 2', x: 5, y: 3, width: 1, height: 1, sides: {} },
      { id: 3, name: 'Regal 3', x: 8, y: 3, width: 1, height: 1, sides: {} },
    ],
  })
  const places = [
    { productId: 1, shelfId: 1, side: 'top' as const, part: 1 },
    { productId: 2, shelfId: 2, side: 'top' as const, part: 1 },
    { productId: 3, shelfId: 3, side: 'top' as const, part: 1 },
  ]
  const entries = [entry(1, 'Milch'), entry(2, 'Butter'), entry(3, 'Käse')]
  return planRoute(basePlan, entries, places)
}

describe('routeProgress', () => {
  it('reports nothing done and the first stop as next when nothing is checked', () => {
    const route = threeStopRoute()
    const progress = routeProgress(route, new Set())
    expect(progress.doneStopIndexes).toEqual([])
    expect(progress.nextStopIndex).toBe(0)
    expect(progress.finished).toBe(false)
  })

  it('reports the next stop as the first one with an open entry', () => {
    const route = threeStopRoute()
    const firstStopProductId = route.stops[0]!.entries[0]!.id
    const progress = routeProgress(route, new Set([firstStopProductId]))
    expect(progress.doneStopIndexes).toEqual([0])
    expect(progress.nextStopIndex).toBe(1)
    expect(progress.finished).toBe(false)
  })

  it('is finished once every stop is done, ignoring unknown entries', () => {
    const route = threeStopRoute()
    const checkedIds = new Set(route.stops.flatMap(stop => stop.entries.map(item => item.id)))
    const progress = routeProgress(route, checkedIds)
    expect(progress.doneStopIndexes).toEqual([0, 1, 2])
    expect(progress.nextStopIndex).toBeNull()
    expect(progress.finished).toBe(true)

    const withUnknownOpen = routeProgress({ ...route, unknown: [entry(4, 'Unbekannt')] }, checkedIds)
    expect(withUnknownOpen.finished).toBe(true)
  })

  it('reports a stop done when its entries are a mix of checked and skipped ids', () => {
    const basePlan = plan({
      shelves: [{ id: 1, name: 'Regal 1', x: 2, y: 3, width: 1, height: 1, sides: {} }],
    })
    const places = [
      { productId: 1, shelfId: 1, side: 'top' as const, part: 1 },
      { productId: 2, shelfId: 1, side: 'top' as const, part: 1 },
    ]
    const entries = [entry(1, 'Milch'), entry(2, 'Butter')]
    const route = planRoute(basePlan, entries, places)

    const checkedProgress = routeProgress(route, new Set([1]))
    expect(checkedProgress.doneStopIndexes).toEqual([])

    const mixedProgress = routeProgress(route, new Set([1, 2]))
    expect(mixedProgress.doneStopIndexes).toEqual([0])
    expect(mixedProgress.finished).toBe(true)
  })

  it('is not finished when the route has no stops', () => {
    const progress = routeProgress({ stops: [], unknown: [entry(4, 'Unbekannt')], path: [], problem: null }, new Set())
    expect(progress.nextStopIndex).toBeNull()
    expect(progress.finished).toBe(false)
  })

  it('reports a stop skipped when every entry is checked or skipped and at least one is skipped', () => {
    const basePlan = plan({
      shelves: [{ id: 1, name: 'Regal 1', x: 2, y: 3, width: 1, height: 1, sides: {} }],
    })
    const places = [
      { productId: 1, shelfId: 1, side: 'top' as const, part: 1 },
      { productId: 2, shelfId: 1, side: 'top' as const, part: 1 },
    ]
    const entries = [entry(1, 'Milch'), entry(2, 'Butter')]
    const route = planRoute(basePlan, entries, places)

    const skippedProgress = routeProgress(route, new Set([1, 2]), new Set([2]))
    expect(skippedProgress.doneStopIndexes).toEqual([0])
    expect(skippedProgress.skippedStopIndexes).toEqual([0])

    const checkedProgress = routeProgress(route, new Set([1, 2]), new Set())
    expect(checkedProgress.skippedStopIndexes).toEqual([])
  })
})

describe('moveEntryToSection', () => {
  it('moves an entry into an existing stop at the target section', () => {
    const basePlan = plan({
      shelves: [
        { id: 1, name: 'Regal 1', x: 2, y: 3, width: 1, height: 1, sides: {} },
        { id: 2, name: 'Regal 2', x: 5, y: 3, width: 1, height: 1, sides: {} },
      ],
    })
    const places = [
      { productId: 1, shelfId: 1, side: 'top' as const, part: 1 },
      { productId: 2, shelfId: 2, side: 'top' as const, part: 1 },
    ]
    const entries = [entry(1, 'Milch'), entry(2, 'Käse')]
    const route = planRoute(basePlan, entries, places)

    const moved = moveEntryToSection(route, basePlan, 1, { shelfId: 2, side: 'top', part: 1 })

    expect(moved.stops).toHaveLength(1)
    expect(moved.stops[0]!.entries.map(item => item.id)).toEqual([2, 1])
  })

  it('inserts a new stop at the cheapest position, keeping the order of other stops', () => {
    const shelfXs = [3, 15]
    const basePlan = corridorPlan(21, { x: 10, y: 1 }, { x: 20, y: 1 }, shelfXs)
    const places = [
      { productId: 1, shelfId: 1, side: 'bottom' as const, part: 1 },
      { productId: 2, shelfId: 2, side: 'bottom' as const, part: 1 },
    ]
    const entries = [entry(1, 'Links'), entry(2, 'Rechts'), entry(3, 'Neu')]
    const route = planRoute(basePlan, entries.slice(0, 2), places)
    expect(route.stops.map(stop => stop.section.shelfId)).toEqual([1, 2])

    const moved = moveEntryToSection(
      { ...route, unknown: [entry(3, 'Neu')] },
      { ...basePlan, shelves: [...basePlan.shelves, { id: 3, name: 'Regal 3', x: 18, y: 0, width: 1, height: 1, sides: {} }] },
      3,
      { shelfId: 3, side: 'bottom', part: 1 },
    )

    expect(moved.stops.map(stop => stop.section.shelfId)).toEqual([1, 2, 3])
    expect(moved.unknown).toEqual([])
  })

  it('inserts a new stop between existing stops when that adds the least walking', () => {
    const basePlan = corridorPlan(21, { x: 10, y: 1 }, { x: 20, y: 1 }, [3, 15, 12])
    const places = [
      { productId: 1, shelfId: 1, side: 'bottom' as const, part: 1 },
      { productId: 2, shelfId: 2, side: 'bottom' as const, part: 1 },
    ]
    const route = planRoute(basePlan, [entry(1, 'Links'), entry(2, 'Rechts'), entry(3, 'Neu')], places)
    expect(route.stops.map(stop => stop.section.shelfId)).toEqual([1, 2])

    const moved = moveEntryToSection(route, basePlan, 3, { shelfId: 3, side: 'bottom', part: 1 })

    expect(moved.stops.map(stop => stop.section.shelfId)).toEqual([1, 3, 2])
    expect(moved.stops.map(stop => stop.arrival)).toEqual([{ x: 3, y: 1 }, { x: 12, y: 1 }, { x: 15, y: 1 }])
    expect(moved.unknown).toEqual([])
  })

  it('drops a stop left empty and moves an unknown entry into the matching stop', () => {
    const basePlan = plan({
      shelves: [{ id: 1, name: 'Regal 1', x: 2, y: 3, width: 1, height: 1, sides: {} }],
    })
    const places = [{ productId: 1, shelfId: 1, side: 'top' as const, part: 1 }]
    const route = planRoute(basePlan, [entry(1, 'Milch')], places)
    expect(route.stops).toHaveLength(1)

    const withUnknown = { ...route, unknown: [entry(2, 'Unbekannt')] }
    const moved = moveEntryToSection(withUnknown, basePlan, 1, { shelfId: 1, side: 'top', part: 1 })
    expect(moved.stops).toHaveLength(1)
    expect(moved.stops[0]!.entries.map(item => item.id)).toEqual([1])

    const movedUnknown = moveEntryToSection(moved, basePlan, 2, { shelfId: 1, side: 'top', part: 1 })
    expect(movedUnknown.unknown).toEqual([])
    expect(movedUnknown.stops[0]!.entries.map(item => item.id)).toEqual([1, 2])
  })
})

describe('splitPathAtStop', () => {
  it('splits at the start when the next stop is the first one', () => {
    const route = threeStopRoute()
    const { walked, ahead } = splitPathAtStop(route, 0)
    expect(walked).toEqual([route.path[0]])
    expect(ahead).toEqual(route.path)
  })

  it('splits at the previous stop for a middle stop', () => {
    const route = threeStopRoute()
    const { walked, ahead } = splitPathAtStop(route, 1)
    expect(walked[0]).toEqual(route.path[0])
    expect(walked.at(-1)).toEqual(route.stops[0]!.arrival)
    expect(ahead[0]).toEqual(route.stops[0]!.arrival)
    expect(ahead.at(-1)).toEqual(route.path.at(-1))
  })

  it('splits at the last stop when every stop is done', () => {
    const route = threeStopRoute()
    const lastStop = route.stops[route.stops.length - 1]!
    const { walked, ahead } = splitPathAtStop(route, route.stops.length)
    expect(walked.at(-1)).toEqual(lastStop.arrival)
    expect(ahead[0]).toEqual(lastStop.arrival)
    expect(ahead.at(-1)).toEqual(route.path.at(-1))
  })

  it('splits at a stop whose arrival lies on a straight run of the path', () => {
    const basePlan = corridorPlan(10, { x: 0, y: 1 }, { x: 9, y: 1 }, [3, 6])
    const places = [
      { productId: 1, shelfId: 1, side: 'bottom' as const, part: 1 },
      { productId: 2, shelfId: 2, side: 'bottom' as const, part: 1 },
    ]
    const route = planRoute(basePlan, [entry(1), entry(2)], places)
    expect(route.path).toEqual([{ x: 0, y: 1 }, { x: 9, y: 1 }])

    const { walked, ahead } = splitPathAtStop(route, 1)

    expect(walked).toEqual([{ x: 0, y: 1 }, { x: 3, y: 1 }])
    expect(ahead).toEqual([{ x: 3, y: 1 }, { x: 9, y: 1 }])
  })
})

describe('walkingOrder', () => {
  it('orders occupied sections by the walking route from the entrance', () => {
    const shelfXs = [8, 13, 0]
    const basePlan = corridorPlan(21, { x: 10, y: 1 }, { x: 20, y: 1 }, shelfXs)
    const places = shelfXs.map((_, index) => ({ productId: index + 1, shelfId: index + 1, side: 'bottom' as const, part: 1 }))

    const order = walkingOrder(basePlan, places)

    expect(order.get('2:bottom:1')).toBe(order.size - 1)
    expect(order.size).toBe(3)
  })

  it('ignores sections without a place', () => {
    const basePlan = corridorPlan(21, { x: 10, y: 1 }, { x: 20, y: 1 }, [3, 15])
    const places = [{ productId: 1, shelfId: 1, side: 'bottom' as const, part: 1 }]

    const order = walkingOrder(basePlan, places)

    expect(order.size).toBe(1)
    expect(order.has('2:bottom:1')).toBe(false)
  })
})

describe('newOpenEntries', () => {
  it('finds open items that are not part of the fixed route', () => {
    const routeEntryIds = new Set([1, 2])
    const items = [
      { productId: 1, checked: false },
      { productId: 2, checked: true },
      { productId: 3, checked: false },
      { productId: 4, checked: true },
    ]

    const result = newOpenEntries(routeEntryIds, items)

    expect(result).toEqual([{ productId: 3, checked: false }])
  })
})
