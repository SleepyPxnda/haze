import type { FloorPlan, Point, Section } from './floorPlan'
import { aisleGrid, reachability, sectionKey } from './floorPlan'
import type { CategoryPlacement, LocatableProduct, ProductOverride } from './location'
import { locateProduct } from './location'
import type { Unit } from './quickInput'

export interface RouteEntry extends LocatableProduct {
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

export function buildStops(plan: FloorPlan, entries: RouteEntry[], placements: CategoryPlacement[], overrides: ProductOverride[] = []): { stops: RouteStop[], unknown: RouteEntry[] } {
  const groups = new Map<string, RouteStop>()
  const unknown: RouteEntry[] = []

  for (const entry of entries) {
    const section = locateProduct(entry, plan, placements, overrides)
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

function mergeCollinear(points: Point[]): Point[] {
  if (points.length <= 2) return points
  const result: Point[] = [points[0]!]
  for (let index = 1; index < points.length - 1; index++) {
    const previous = result[result.length - 1]!
    const current = points[index]!
    const next = points[index + 1]!
    const directionBefore = { x: current.x - previous.x, y: current.y - previous.y }
    const directionAfter = { x: next.x - current.x, y: next.y - current.y }
    if (directionBefore.x !== directionAfter.x || directionBefore.y !== directionAfter.y) {
      result.push(current)
    }
  }
  result.push(points[points.length - 1]!)
  return result
}

function walkRoute(plan: Pick<FloorPlan, 'columns' | 'rows' | 'entrance' | 'checkout' | 'shelves' | 'walls'>, orderedStops: RouteStop[]): { cells: Point[], arrivals: (Point | null)[] } {
  const entrance = plan.entrance
  const checkout = plan.checkout
  if (!entrance || !checkout) return { cells: [], arrivals: orderedStops.map(() => null) }

  const cells: Point[] = [entrance]
  const arrivals: (Point | null)[] = []
  let currentPoint = entrance

  for (const stop of orderedStops) {
    const { distances, predecessors } = distancesFrom(plan, [currentPoint])
    const chosen = closestCell(distances, stop.section.accessCells)
    arrivals.push(chosen)
    if (!chosen) continue
    const segment = reconstructPath(predecessors, currentPoint, chosen)
    cells.push(...segment.slice(1))
    currentPoint = chosen
  }

  const { distances, predecessors } = distancesFrom(plan, [currentPoint])
  if (distanceAt(distances, checkout) !== Number.POSITIVE_INFINITY) {
    const segment = reconstructPath(predecessors, currentPoint, checkout)
    cells.push(...segment.slice(1))
  }

  return { cells, arrivals }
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

export function planRoute(plan: FloorPlan, entries: RouteEntry[], placements: CategoryPlacement[], overrides: ProductOverride[] = []): Route {
  if (entries.length === 0) {
    return { stops: [], unknown: [], path: [], problem: { type: 'no-entries' } }
  }

  const blocking = reachability(plan).find(problem =>
    problem.type === 'entrance-missing' || problem.type === 'checkout-missing' || problem.type === 'checkout-unreachable')
  if (blocking) {
    return { stops: [], unknown: [], path: [], problem: { type: 'plan-incomplete', reason: reasonFor(blocking.type) } }
  }

  const { stops, unknown } = buildStops(plan, entries, placements, overrides)
  const ordered = orderStops(plan, stops)
  const { cells, arrivals } = walkRoute(plan, ordered)
  const plannedStops = ordered.map((stop, index) => ({ ...stop, arrival: arrivals[index] ?? stop.section.accessCells[0]! }))
  return { stops: plannedStops, unknown, path: mergeCollinear(cells), problem: null }
}
