import type { FloorPlan, Point, Section } from './floorPlan'
import { aisleGrid, findSection, reachability, sectionKey, sections } from './floorPlan'
import type { ProductPlace } from './location'
import { locateProduct } from './location'
import type { Unit } from './quickInput'

export interface RouteEntry {
  id: number
  productName: string
  quantity: number
  unit: Unit | null
}

export interface RouteStop {
  section: Section
  entries: RouteEntry[]
}

export interface PlannedStop extends RouteStop {
  arrival: Point
  pathIndex: number
}

export interface RouteProgress {
  doneStopIndexes: number[]
  skippedStopIndexes: number[]
  nextStopIndex: number | null
  finished: boolean
}

export type RouteProblemType = 'no-entries' | 'plan-incomplete'

export interface RouteProblem {
  type: RouteProblemType
  reason?: string
}

export interface Route {
  stops: PlannedStop[]
  unknown: RouteEntry[]
  path: Point[]
  problem: RouteProblem | null
}

export interface DistanceResult {
  distances: number[][]
  predecessors: (Point | null)[][]
}

const neighbourDeltas: Point[] = [
  { x: 0, y: -1 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 1, y: 0 },
]

export function distancesFrom(plan: Pick<FloorPlan, 'columns' | 'rows' | 'shelves' | 'walls'>, sources: Point[]): DistanceResult {
  const grid = aisleGrid(plan)
  const distances: number[][] = Array.from({ length: plan.rows }, () => Array.from({ length: plan.columns }, () => Number.POSITIVE_INFINITY))
  const predecessors: (Point | null)[][] = Array.from({ length: plan.rows }, () => Array.from({ length: plan.columns }, () => null))
  const queue: Point[] = []

  for (const source of sources) {
    if (source.x < 0 || source.y < 0 || source.x >= plan.columns || source.y >= plan.rows) continue
    if (!grid[source.y]?.[source.x]) continue
    if (distances[source.y]![source.x] === 0) continue
    distances[source.y]![source.x] = 0
    queue.push(source)
  }

  let head = 0
  while (head < queue.length) {
    const current = queue[head]!
    head += 1
    const currentDistance = distances[current.y]![current.x]!
    for (const delta of neighbourDeltas) {
      const next = { x: current.x + delta.x, y: current.y + delta.y }
      if (next.x < 0 || next.y < 0 || next.x >= plan.columns || next.y >= plan.rows) continue
      if (!grid[next.y]?.[next.x]) continue
      if (distances[next.y]![next.x] !== Number.POSITIVE_INFINITY) continue
      distances[next.y]![next.x] = currentDistance + 1
      predecessors[next.y]![next.x] = current
      queue.push(next)
    }
  }

  return { distances, predecessors }
}

function distanceAt(distances: number[][], point: Point): number {
  return distances[point.y]?.[point.x] ?? Number.POSITIVE_INFINITY
}

function closestCell(distances: number[][], cells: Point[]): Point | null {
  let best: Point | null = null
  let bestDistance = Number.POSITIVE_INFINITY
  for (const cell of cells) {
    const distance = distanceAt(distances, cell)
    if (distance < bestDistance) {
      bestDistance = distance
      best = cell
    }
  }
  return best
}

export function buildStops(plan: FloorPlan, entries: RouteEntry[], places: ProductPlace[]): { stops: RouteStop[], unknown: RouteEntry[] } {
  const groups = new Map<string, RouteStop>()
  const unknown: RouteEntry[] = []

  for (const entry of entries) {
    const section = locateProduct(entry.id, plan, places)
    if (!section || section.reachable === false) {
      unknown.push(entry)
      continue
    }
    const key = sectionKey(section)
    const existing = groups.get(key)
    if (existing) existing.entries.push(entry)
    else groups.set(key, { section, entries: [entry] })
  }

  return { stops: [...groups.values()], unknown }
}

function compareLabels(first: string, second: string): number {
  return first.localeCompare(second, 'de', { sensitivity: 'base' })
}

function buildDistanceMatrix(plan: Pick<FloorPlan, 'columns' | 'rows' | 'entrance' | 'checkout' | 'shelves' | 'walls'>, stops: RouteStop[]): number[][] {
  const entrance = plan.entrance!
  const checkout = plan.checkout!
  const size = stops.length + 2
  const last = size - 1
  const matrix: number[][] = Array.from({ length: size }, () => Array.from({ length: size }, () => Number.POSITIVE_INFINITY))
  matrix[0]![0] = 0
  matrix[last]![last] = 0

  const fromEntrance = distancesFrom(plan, [entrance])
  for (let index = 0; index < stops.length; index++) {
    const distance = distanceAt(fromEntrance.distances, closestCell(fromEntrance.distances, stops[index]!.section.accessCells) ?? entrance)
    matrix[0]![index + 1] = distance
    matrix[index + 1]![0] = distance
  }
  matrix[0]![last] = distanceAt(fromEntrance.distances, checkout)
  matrix[last]![0] = matrix[0]![last]!

  for (let i = 0; i < stops.length; i++) {
    const fromStop = distancesFrom(plan, stops[i]!.section.accessCells)
    for (let j = i + 1; j < stops.length; j++) {
      const distance = distanceAt(fromStop.distances, closestCell(fromStop.distances, stops[j]!.section.accessCells) ?? checkout)
      matrix[i + 1]![j + 1] = distance
      matrix[j + 1]![i + 1] = distance
    }
    matrix[i + 1]![last] = distanceAt(fromStop.distances, checkout)
    matrix[last]![i + 1] = matrix[i + 1]![last]!
  }

  return matrix
}

function heldKarpOrder(matrix: number[][], stops: RouteStop[]): number[] {
  const n = stops.length
  const last = n + 1
  const dp: number[][] = Array.from({ length: 1 << n }, () => Array.from({ length: n }, () => Number.POSITIVE_INFINITY))
  const parent: number[][] = Array.from({ length: 1 << n }, () => Array.from({ length: n }, () => -1))

  for (let i = 0; i < n; i++) {
    dp[1 << i]![i] = matrix[0]![i + 1]!
  }

  for (let mask = 1; mask < (1 << n); mask++) {
    for (let j = 0; j < n; j++) {
      if (!(mask & (1 << j))) continue
      const currentCost = dp[mask]![j]!
      if (currentCost === Number.POSITIVE_INFINITY) continue
      for (let k = 0; k < n; k++) {
        if (mask & (1 << k)) continue
        const nextMask = mask | (1 << k)
        const candidateCost = currentCost + matrix[j + 1]![k + 1]!
        if (candidateCost < dp[nextMask]![k]!) {
          dp[nextMask]![k] = candidateCost
          parent[nextMask]![k] = j
        }
      }
    }
  }

  const fullMask = (1 << n) - 1
  let bestEnd = 0
  let bestCost = Number.POSITIVE_INFINITY
  let bestLabel = ''
  for (let i = 0; i < n; i++) {
    const cost = dp[fullMask]![i]! + matrix[i + 1]![last]!
    const label = stops[i]!.section.label
    if (cost < bestCost || (cost === bestCost && compareLabels(label, bestLabel) < 0)) {
      bestCost = cost
      bestEnd = i
      bestLabel = label
    }
  }

  const order: number[] = []
  let mask = fullMask
  let current: number = bestEnd
  while (current !== -1) {
    order.push(current)
    const previous = parent[mask]![current]!
    mask ^= 1 << current
    current = previous
  }
  order.reverse()
  return order
}

function nearestNeighbourOrder(matrix: number[][], stops: RouteStop[]): number[] {
  const n = stops.length
  const visited = Array.from({ length: n }, () => false)
  const order: number[] = []
  let currentNode = 0

  for (let step = 0; step < n; step++) {
    let bestIndex = -1
    let bestDistance = Number.POSITIVE_INFINITY
    let bestLabel = ''
    for (let i = 0; i < n; i++) {
      if (visited[i]) continue
      const distance = matrix[currentNode]![i + 1]!
      const label = stops[i]!.section.label
      if (distance < bestDistance || (distance === bestDistance && compareLabels(label, bestLabel) < 0)) {
        bestDistance = distance
        bestIndex = i
        bestLabel = label
      }
    }
    visited[bestIndex] = true
    order.push(bestIndex)
    currentNode = bestIndex + 1
  }

  return order
}

function routeCost(matrix: number[][], order: number[], last: number): number {
  if (order.length === 0) return matrix[0]![last]!
  let cost = matrix[0]![order[0]! + 1]!
  for (let index = 0; index < order.length - 1; index++) {
    cost += matrix[order[index]! + 1]![order[index + 1]! + 1]!
  }
  cost += matrix[order[order.length - 1]! + 1]![last]!
  return cost
}

function twoOpt(matrix: number[][], initialOrder: number[], last: number): number[] {
  let current = initialOrder.slice()
  let improved = true
  while (improved) {
    improved = false
    for (let i = 0; i < current.length - 1; i++) {
      for (let j = i + 1; j < current.length; j++) {
        const candidate = [...current.slice(0, i), ...current.slice(i, j + 1).reverse(), ...current.slice(j + 1)]
        if (routeCost(matrix, candidate, last) < routeCost(matrix, current, last)) {
          current = candidate
          improved = true
        }
      }
    }
  }
  return current
}

export function orderStops(plan: Pick<FloorPlan, 'columns' | 'rows' | 'entrance' | 'checkout' | 'shelves' | 'walls'>, stops: RouteStop[]): RouteStop[] {
  if (stops.length === 0) return []
  const sorted = stops.slice().sort((first, second) => compareLabels(first.section.label, second.section.label))
  if (!plan.entrance || !plan.checkout) return sorted

  const matrix = buildDistanceMatrix(plan, sorted)
  const order = sorted.length <= 12
    ? heldKarpOrder(matrix, sorted)
    : twoOpt(matrix, nearestNeighbourOrder(matrix, sorted), sorted.length + 1)

  return order.map(index => sorted[index]!)
}

export function walkingOrder(plan: FloorPlan, places: ProductPlace[]): Map<string, number> {
  const occupiedKeys = new Set(places.map(place => sectionKey(place)))
  const stops: RouteStop[] = sections(plan)
    .filter(section => occupiedKeys.has(sectionKey(section)) && section.reachable !== false)
    .map(section => ({ section, entries: [] }))
  const ordered = orderStops(plan, stops)
  const order = new Map<string, number>()
  ordered.forEach((stop, index) => order.set(sectionKey(stop.section), index))
  return order
}

function reconstructPath(predecessors: (Point | null)[][], from: Point, to: Point): Point[] {
  if (from.x === to.x && from.y === to.y) return [from]
  const path: Point[] = []
  let current: Point | null = to
  while (current) {
    path.push(current)
    if (current.x === from.x && current.y === from.y) break
    current = predecessors[current.y]?.[current.x] ?? null
  }
  path.reverse()
  return path
}

function collinearKeepFlags(points: Point[]): boolean[] {
  const keep = points.map(() => false)
  if (points.length === 0) return keep
  keep[0] = true
  keep[points.length - 1] = true
  if (points.length <= 2) return keep
  for (let index = 1; index < points.length - 1; index++) {
    const previous = points[index - 1]!
    const current = points[index]!
    const next = points[index + 1]!
    const directionBefore = { x: current.x - previous.x, y: current.y - previous.y }
    const directionAfter = { x: next.x - current.x, y: next.y - current.y }
    if (directionBefore.x !== directionAfter.x || directionBefore.y !== directionAfter.y) {
      keep[index] = true
    }
  }
  return keep
}

function mergeCollinear(points: Point[]): Point[] {
  if (points.length <= 2) return points
  const keep = collinearKeepFlags(points)
  return points.filter((_, index) => keep[index])
}

function mergedPathIndex(keepFlags: boolean[], rawIndex: number): number {
  let mergedIndex = -1
  for (let index = 0; index <= rawIndex && index < keepFlags.length; index++) {
    if (keepFlags[index]) mergedIndex += 1
  }
  return Math.max(0, mergedIndex)
}

function walkRoute(plan: Pick<FloorPlan, 'columns' | 'rows' | 'entrance' | 'checkout' | 'shelves' | 'walls'>, orderedStops: RouteStop[]): { cells: Point[], arrivals: (Point | null)[], arrivalIndices: number[] } {
  const entrance = plan.entrance
  const checkout = plan.checkout
  if (!entrance || !checkout) return { cells: [], arrivals: orderedStops.map(() => null), arrivalIndices: orderedStops.map(() => 0) }

  const cells: Point[] = [entrance]
  const arrivals: (Point | null)[] = []
  const arrivalIndices: number[] = []
  let currentPoint = entrance

  for (const stop of orderedStops) {
    const { distances, predecessors } = distancesFrom(plan, [currentPoint])
    const chosen = closestCell(distances, stop.section.accessCells)
    arrivals.push(chosen)
    if (!chosen) {
      arrivalIndices.push(cells.length - 1)
      continue
    }
    const segment = reconstructPath(predecessors, currentPoint, chosen)
    cells.push(...segment.slice(1))
    arrivalIndices.push(cells.length - 1)
    currentPoint = chosen
  }

  const { distances, predecessors } = distancesFrom(plan, [currentPoint])
  if (distanceAt(distances, checkout) !== Number.POSITIVE_INFINITY) {
    const segment = reconstructPath(predecessors, currentPoint, checkout)
    cells.push(...segment.slice(1))
  }

  return { cells, arrivals, arrivalIndices }
}

export function routePath(plan: Pick<FloorPlan, 'columns' | 'rows' | 'entrance' | 'checkout' | 'shelves' | 'walls'>, orderedStops: RouteStop[]): Point[] {
  return mergeCollinear(walkRoute(plan, orderedStops).cells)
}

function reasonFor(type: ReturnType<typeof reachability>[number]['type']): string {
  switch (type) {
    case 'entrance-missing':
      return 'Eingang fehlt.'
    case 'checkout-missing':
      return 'Kasse fehlt.'
    default:
      return 'Die Kasse ist vom Eingang aus nicht erreichbar.'
  }
}

export function planRoute(plan: FloorPlan, entries: RouteEntry[], places: ProductPlace[]): Route {
  if (entries.length === 0) {
    return { stops: [], unknown: [], path: [], problem: { type: 'no-entries' } }
  }

  const blocking = reachability(plan).find(problem =>
    problem.type === 'entrance-missing' || problem.type === 'checkout-missing' || problem.type === 'checkout-unreachable')
  if (blocking) {
    return { stops: [], unknown: [], path: [], problem: { type: 'plan-incomplete', reason: reasonFor(blocking.type) } }
  }

  const { stops, unknown } = buildStops(plan, entries, places)
  const ordered = orderStops(plan, stops)
  const { cells, arrivals, arrivalIndices } = walkRoute(plan, ordered)
  const keepFlags = collinearKeepFlags(cells)
  const plannedStops = ordered.map((stop, index) => ({
    ...stop,
    arrival: arrivals[index] ?? stop.section.accessCells[0]!,
    pathIndex: mergedPathIndex(keepFlags, arrivalIndices[index] ?? 0),
  }))
  return { stops: plannedStops, unknown, path: mergeCollinear(cells), problem: null }
}

function sectionDistance(plan: Pick<FloorPlan, 'columns' | 'rows' | 'shelves' | 'walls'>, fromCells: Point[], toCells: Point[]): number {
  const { distances } = distancesFrom(plan, fromCells)
  const closest = closestCell(distances, toCells)
  return closest ? distanceAt(distances, closest) : Number.POSITIVE_INFINITY
}

function insertStopAtCheapestPosition(plan: Pick<FloorPlan, 'columns' | 'rows' | 'entrance' | 'checkout' | 'shelves' | 'walls'>, stops: RouteStop[], newStop: RouteStop): RouteStop[] {
  if (!plan.entrance || !plan.checkout) return [...stops, newStop]
  const endpoints: Point[][] = [[plan.entrance], ...stops.map(stop => stop.section.accessCells), [plan.checkout]]
  let bestIndex = stops.length
  let bestAdded = Number.POSITIVE_INFINITY
  for (let index = 0; index <= stops.length; index++) {
    const previousCells = endpoints[index]!
    const nextCells = endpoints[index + 1]!
    const direct = sectionDistance(plan, previousCells, nextCells)
    const viaNew = sectionDistance(plan, previousCells, newStop.section.accessCells) + sectionDistance(plan, newStop.section.accessCells, nextCells)
    const added = viaNew - direct
    if (added < bestAdded) {
      bestAdded = added
      bestIndex = index
    }
  }
  return [...stops.slice(0, bestIndex), newStop, ...stops.slice(bestIndex)]
}

function rebuildPlannedStops(plan: Pick<FloorPlan, 'columns' | 'rows' | 'entrance' | 'checkout' | 'shelves' | 'walls'>, stops: RouteStop[]): { stops: PlannedStop[], path: Point[] } {
  const { cells, arrivals, arrivalIndices } = walkRoute(plan, stops)
  const keepFlags = collinearKeepFlags(cells)
  const plannedStops = stops.map((stop, index) => ({
    ...stop,
    arrival: arrivals[index] ?? stop.section.accessCells[0]!,
    pathIndex: mergedPathIndex(keepFlags, arrivalIndices[index] ?? 0),
  }))
  return { stops: plannedStops, path: mergeCollinear(cells) }
}

export function moveEntryToSection(route: Route, plan: FloorPlan, entryId: number, location: Pick<Section, 'shelfId' | 'side' | 'part'>): Route {
  const targetSection = findSection(plan, location)
  if (!targetSection || targetSection.reachable === false) return route

  let movedEntry: RouteEntry | undefined
  const stopsWithoutEntry = route.stops
    .map(stop => ({ ...stop, entries: stop.entries.filter((entry) => {
      if (entry.id !== entryId) return true
      movedEntry = entry
      return false
    }) }))
    .filter(stop => stop.entries.length > 0)
  const unknownWithoutEntry = route.unknown.filter((entry) => {
    if (entry.id !== entryId) return true
    if (!movedEntry) movedEntry = entry
    return false
  })

  if (!movedEntry) return route

  const existingIndex = stopsWithoutEntry.findIndex(stop => sectionKey(stop.section) === sectionKey(targetSection))
  const stops = existingIndex === -1
    ? insertStopAtCheapestPosition(plan, stopsWithoutEntry, { section: targetSection, entries: [movedEntry] })
    : stopsWithoutEntry.map((stop, index) => index === existingIndex ? { ...stop, entries: [...stop.entries, movedEntry!] } : stop)

  const { stops: plannedStops, path } = rebuildPlannedStops(plan, stops)
  return { ...route, stops: plannedStops, unknown: unknownWithoutEntry, path }
}

export function routeProgress(route: Route, checkedProductIds: Set<number>, skippedProductIds: Set<number> = new Set()): RouteProgress {
  const doneStopIndexes: number[] = []
  const skippedStopIndexes: number[] = []
  let nextStopIndex: number | null = null
  for (let index = 0; index < route.stops.length; index++) {
    const stop = route.stops[index]!
    const done = stop.entries.every(entry => checkedProductIds.has(entry.id))
    if (done) {
      doneStopIndexes.push(index)
      if (stop.entries.some(entry => skippedProductIds.has(entry.id))) skippedStopIndexes.push(index)
    }
    else if (nextStopIndex === null) nextStopIndex = index
  }
  return { doneStopIndexes, skippedStopIndexes, nextStopIndex, finished: route.stops.length > 0 && nextStopIndex === null }
}

function samePoint(first: Point, second: Point): boolean {
  return first.x === second.x && first.y === second.y
}

function liesBetween(point: Point, start: Point, end: Point): boolean {
  const onLine = (point.x === start.x && start.x === end.x) || (point.y === start.y && start.y === end.y)
  const withinX = Math.min(start.x, end.x) <= point.x && point.x <= Math.max(start.x, end.x)
  const withinY = Math.min(start.y, end.y) <= point.y && point.y <= Math.max(start.y, end.y)
  return onLine && withinX && withinY
}

export function splitPathAtStop(route: Route, stopIndex: number): { walked: Point[], ahead: Point[] } {
  const previousStop = stopIndex <= 0 ? undefined : route.stops[stopIndex - 1]
  const splitPosition = previousStop?.pathIndex ?? 0
  const walked = route.path.slice(0, splitPosition + 1)
  const ahead = route.path.slice(splitPosition)
  const corner = route.path[splitPosition]
  const following = route.path[splitPosition + 1]
  const arrival = previousStop?.arrival
  if (!arrival || !corner || !following || samePoint(arrival, corner) || !liesBetween(arrival, corner, following)) {
    return { walked, ahead }
  }
  return {
    walked: [...walked, arrival],
    ahead: [arrival, ...ahead.slice(1)],
  }
}

export interface OpenListEntry {
  productId: number
  checked: boolean
}

export function newOpenEntries<Entry extends OpenListEntry>(routeEntryIds: Set<number>, items: Entry[]): Entry[] {
  return items.filter(item => !item.checked && !routeEntryIds.has(item.productId))
}
