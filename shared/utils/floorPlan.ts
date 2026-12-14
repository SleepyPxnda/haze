export type Side = 'top' | 'bottom' | 'left' | 'right'

export interface Point {
  x: number
  y: number
}

export interface Rectangle {
  x: number
  y: number
  width: number
  height: number
}

export interface ShelfRectangle extends Rectangle {
  id: number
  name: string
  sides: Partial<Record<Side, number>>
}

export interface WallRectangle extends Rectangle {
  id: number
}

export interface FloorPlan {
  columns: number
  rows: number
  entrance: Point | null
  checkout: Point | null
  shelves: ShelfRectangle[]
  walls: WallRectangle[]
}

export interface Section {
  shelfId: number
  shelfName: string
  side: Side
  part: number
  parts: number
  label: string
  accessCells: Point[]
  reachable: boolean | null
}

export type ReachabilityProblemType
  = 'entrance-missing'
    | 'checkout-missing'
    | 'shelf-without-side'
    | 'shelf-unreachable'
    | 'checkout-unreachable'

export interface ReachabilityProblem {
  type: ReachabilityProblemType
  shelfId?: number
  shelfName?: string
}

const sideLabels: Record<Side, string> = {
  top: 'oben',
  bottom: 'unten',
  left: 'links',
  right: 'rechts',
}

export function rectanglesOverlap(first: Rectangle, second: Rectangle): boolean {
  return !(
    first.x + first.width <= second.x
    || second.x + second.width <= first.x
    || first.y + first.height <= second.y
    || second.y + second.height <= first.y
  )
}

export function rectangleContainsPoint(rectangle: Rectangle, point: Point): boolean {
  return point.x >= rectangle.x
    && point.x < rectangle.x + rectangle.width
    && point.y >= rectangle.y
    && point.y < rectangle.y + rectangle.height
}

export function fitsInGrid(rectangle: Rectangle, columns: number, rows: number): boolean {
  return rectangle.x >= 0
    && rectangle.y >= 0
    && rectangle.width >= 1
    && rectangle.height >= 1
    && rectangle.x + rectangle.width <= columns
    && rectangle.y + rectangle.height <= rows
}

export function pointFitsInGrid(point: Point, columns: number, rows: number): boolean {
  return point.x >= 0 && point.y >= 0 && point.x < columns && point.y < rows
}

export function shelfPlacementIsValid(plan: Pick<FloorPlan, 'columns' | 'rows' | 'entrance' | 'checkout' | 'shelves' | 'walls'>, rectangle: Rectangle, excludeShelfId?: number): boolean {
  if (!fitsInGrid(rectangle, plan.columns, plan.rows)) return false
  if (plan.entrance && rectangleContainsPoint(rectangle, plan.entrance)) return false
  if (plan.checkout && rectangleContainsPoint(rectangle, plan.checkout)) return false
  if (plan.shelves.some(shelf => shelf.id !== excludeShelfId && rectanglesOverlap(shelf, rectangle))) return false
  return !plan.walls.some(wall => rectanglesOverlap(wall, rectangle))
}

export function wallPlacementIsValid(plan: Pick<FloorPlan, 'columns' | 'rows' | 'entrance' | 'checkout' | 'shelves' | 'walls'>, rectangle: Rectangle, excludeWallId?: number): boolean {
  if (!fitsInGrid(rectangle, plan.columns, plan.rows)) return false
  if (plan.entrance && rectangleContainsPoint(rectangle, plan.entrance)) return false
  if (plan.checkout && rectangleContainsPoint(rectangle, plan.checkout)) return false
  if (plan.shelves.some(shelf => rectanglesOverlap(shelf, rectangle))) return false
  return !plan.walls.some(wall => wall.id !== excludeWallId && rectanglesOverlap(wall, rectangle))
}

export function aisleGrid(plan: Pick<FloorPlan, 'columns' | 'rows' | 'shelves' | 'walls'>): boolean[][] {
  const grid = Array.from({ length: plan.rows }, () => Array.from({ length: plan.columns }, () => true))
  for (const rectangle of [...plan.shelves, ...plan.walls]) {
    for (let y = rectangle.y; y < rectangle.y + rectangle.height; y++) {
      for (let x = rectangle.x; x < rectangle.x + rectangle.width; x++) {
        if (y >= 0 && y < plan.rows && x >= 0 && x < plan.columns) {
          const row = grid[y]
          if (row) row[x] = false
        }
      }
    }
  }
  return grid
}

function isAisleCell(grid: boolean[][], columns: number, rows: number, point: Point): boolean {
  if (point.x < 0 || point.y < 0 || point.x >= columns || point.y >= rows) return false
  return grid[point.y]?.[point.x] ?? false
}

function sideLength(shelf: Rectangle, side: Side): number {
  return side === 'top' || side === 'bottom' ? shelf.width : shelf.height
}

function sideCells(shelf: Rectangle, side: Side): Point[] {
  if (side === 'top') return Array.from({ length: shelf.width }, (_, index) => ({ x: shelf.x + index, y: shelf.y - 1 }))
  if (side === 'bottom') return Array.from({ length: shelf.width }, (_, index) => ({ x: shelf.x + index, y: shelf.y + shelf.height }))
  if (side === 'left') return Array.from({ length: shelf.height }, (_, index) => ({ x: shelf.x - 1, y: shelf.y + index }))
  return Array.from({ length: shelf.height }, (_, index) => ({ x: shelf.x + shelf.width, y: shelf.y + index }))
}

export function sectionSides(plan: Pick<FloorPlan, 'columns' | 'rows' | 'shelves' | 'walls'>, shelf: Rectangle): Side[] {
  const grid = aisleGrid(plan)
  const sides: Side[] = ['top', 'bottom', 'left', 'right']
  return sides.filter(side => sideCells(shelf, side).some(cell => isAisleCell(grid, plan.columns, plan.rows, cell)))
}

export function splitSide(length: number, parts: number): number[] {
  const partCount = Math.max(1, Math.min(parts, length))
  const base = Math.floor(length / partCount)
  const sizes = Array.from({ length: partCount }, () => base)
  const lastIndex = sizes.length - 1
  sizes[lastIndex] = (sizes[lastIndex] ?? base) + (length - base * partCount)
  return sizes
}

export function maxPartsForSide(length: number): number {
  return Math.max(1, Math.min(4, length))
}

export function sections(plan: FloorPlan): Section[] {
  const result: Section[] = []
  const reachable = plan.entrance ? reachableCells(plan, plan.entrance) : null
  for (const shelf of plan.shelves) {
    const reachableFacingSides = reachable === null ? null : sidesReachableFrom(plan, shelf, reachable)
    for (const side of sectionSides(plan, shelf)) {
      const length = sideLength(shelf, side)
      const parts = Math.min(shelf.sides[side] ?? 1, maxPartsForSide(length))
      const sizes = splitSide(length, parts)
      const cells = sideCells(shelf, side)
      const reachable = reachableFacingSides === null ? null : reachableFacingSides.includes(side)
      let offset = 0
      for (let part = 1; part <= parts; part++) {
        const size = sizes[part - 1] ?? 0
        const accessCells = cells.slice(offset, offset + size)
        offset += size
        const label = parts === 1
          ? `${shelf.name} · ${sideLabels[side]}`
          : `${shelf.name} · ${sideLabels[side]}, ${part}. Teil`
        result.push({ shelfId: shelf.id, shelfName: shelf.name, side, part, parts, label, accessCells, reachable })
      }
    }
  }
  return result
}

function reachableCells(plan: Pick<FloorPlan, 'columns' | 'rows' | 'shelves' | 'walls'>, start: Point): Set<string> {
  const grid = aisleGrid(plan)
  const visited = new Set<string>()
  if (!isAisleCell(grid, plan.columns, plan.rows, start)) return visited
  const queue: Point[] = [start]
  visited.add(`${start.x},${start.y}`)
  const neighbours = [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }]
  while (queue.length > 0) {
    const current = queue.shift() as Point
    for (const delta of neighbours) {
      const next = { x: current.x + delta.x, y: current.y + delta.y }
      const key = `${next.x},${next.y}`
      if (visited.has(key)) continue
      if (!isAisleCell(grid, plan.columns, plan.rows, next)) continue
      visited.add(key)
      queue.push(next)
    }
  }
  return visited
}

export function nextShelfName(existingNames: string[]): string {
  const used = new Set(
    existingNames
      .map(name => /^Regal (\d+)$/.exec(name)?.[1])
      .filter((value): value is string => value !== undefined)
      .map(Number),
  )
  let candidate = 1
  while (used.has(candidate)) candidate++
  return `Regal ${candidate}`
}

export function reachableSides(plan: Pick<FloorPlan, 'columns' | 'rows' | 'entrance' | 'shelves' | 'walls'>, shelf: Rectangle): Side[] | null {
  if (!plan.entrance) return null
  return sidesReachableFrom(plan, shelf, reachableCells(plan, plan.entrance))
}

function sidesReachableFrom(plan: Pick<FloorPlan, 'columns' | 'rows' | 'shelves' | 'walls'>, shelf: Rectangle, reachable: Set<string>): Side[] {
  return sectionSides(plan, shelf).filter((side) => {
    const cells = sideCells(shelf, side).filter(cell => pointFitsInGrid(cell, plan.columns, plan.rows))
    return cells.some(cell => reachable.has(`${cell.x},${cell.y}`))
  })
}

export function sectionKey(section: Pick<Section, 'shelfId' | 'side' | 'part'>): string {
  return `${section.shelfId}:${section.side}:${section.part}`
}

export function findSection(plan: FloorPlan, location: Pick<Section, 'shelfId' | 'side' | 'part'>): Section | null {
  return sections(plan).find(section => sectionKey(section) === sectionKey(location)) ?? null
}

export interface StoreReadiness {
  ready: boolean
  reason: string | null
}

export function storeReadiness(plan: FloorPlan, placements: unknown[]): StoreReadiness {
  if (!plan.entrance) return { ready: false, reason: 'Eingang fehlt' }
  if (!plan.checkout) return { ready: false, reason: 'Kasse fehlt' }
  if (reachability(plan).some(problem => problem.type === 'checkout-unreachable')) {
    return { ready: false, reason: 'Kasse nicht erreichbar' }
  }
  if (placements.length === 0) return { ready: false, reason: 'Keine Kategorie platziert' }
  return { ready: true, reason: null }
}

export interface ShrinkImpact {
  shelves: number
  walls: number
  placements: number
  exceptions: number
  entrance: boolean
  checkout: boolean
}

export function shrinkImpact<Placement extends { shelfId: number }, OverrideItem extends { shelfId: number }>(
  plan: Pick<FloorPlan, 'columns' | 'rows' | 'entrance' | 'checkout' | 'shelves' | 'walls'> & { placements: Placement[], overrides: OverrideItem[] },
  columns: number,
  rows: number,
): ShrinkImpact {
  const removedShelfIds = new Set(plan.shelves.filter(shelf => !fitsInGrid(shelf, columns, rows)).map(shelf => shelf.id))
  const removedWalls = plan.walls.filter(wall => !fitsInGrid(wall, columns, rows)).length
  return {
    shelves: removedShelfIds.size,
    walls: removedWalls,
    placements: plan.placements.filter(item => removedShelfIds.has(item.shelfId)).length,
    exceptions: plan.overrides.filter(item => removedShelfIds.has(item.shelfId)).length,
    entrance: plan.entrance !== null && !pointFitsInGrid(plan.entrance, columns, rows),
    checkout: plan.checkout !== null && !pointFitsInGrid(plan.checkout, columns, rows),
  }
}

export function shrinkImpactIsEmpty(impact: ShrinkImpact): boolean {
  return impact.shelves === 0 && impact.walls === 0 && impact.placements === 0 && impact.exceptions === 0 && !impact.entrance && !impact.checkout
}

export function shrinkImpactMessage(impact: ShrinkImpact): string | null {
  const parts: string[] = []
  if (impact.shelves > 0) parts.push(impact.shelves === 1 ? '1 Regal' : `${impact.shelves} Regale`)
  if (impact.walls > 0) parts.push(impact.walls === 1 ? '1 Wand' : `${impact.walls} Wände`)
  if (impact.placements > 0) parts.push(impact.placements === 1 ? '1 Platzierung' : `${impact.placements} Platzierungen`)
  if (impact.exceptions > 0) parts.push(impact.exceptions === 1 ? '1 Ausnahme' : `${impact.exceptions} Ausnahmen`)
  if (impact.entrance) parts.push('der Eingang')
  if (impact.checkout) parts.push('die Kasse')
  if (parts.length === 0) return null
  if (parts.length === 1) return `${parts[0]} wird entfernt.`
  return `${parts.slice(0, -1).join(', ')} und ${parts[parts.length - 1]} werden entfernt.`
}

export interface SnapshotGeometry {
  columns: number
  rows: number
  entrance: Point | null
  checkout: Point | null
  shelves: (Rectangle & { id: number, name: string })[]
  shelfSides: { shelfId: number, side: Side, parts: number }[]
  walls: WallRectangle[]
}

export interface SnapshotOverride {
  id: number
  productId: number
  shelfId: number
  side: Side
  part: number
}

export function snapshotFloorPlan(snapshot: SnapshotGeometry): FloorPlan {
  return {
    columns: snapshot.columns,
    rows: snapshot.rows,
    entrance: snapshot.entrance,
    checkout: snapshot.checkout,
    shelves: snapshot.shelves.map(shelf => ({
      ...shelf,
      sides: Object.fromEntries(snapshot.shelfSides.filter(side => side.shelfId === shelf.id).map(side => [side.side, side.parts])) as Partial<Record<Side, number>>,
    })),
    walls: snapshot.walls,
  }
}

export function overridesOutsidePlan<Item extends SnapshotOverride>(plan: FloorPlan, overrides: Item[]): Item[] {
  const validKeys = new Set(sections(plan).map(sectionKey))
  return overrides.filter(item => !validKeys.has(sectionKey(item)))
}

export function restoredOverrides<Item extends SnapshotOverride>(plan: FloorPlan, current: Item[], removedByStep: Item[]): Item[] {
  const validKeys = new Set(sections(plan).map(sectionKey))
  const kept = current.filter(item => validKeys.has(sectionKey(item)))
  const takenProductIds = new Set(kept.map(item => item.productId))
  const takenIds = new Set(kept.map(item => item.id))
  const restored: Item[] = []
  for (const item of removedByStep) {
    if (!validKeys.has(sectionKey(item)) || takenProductIds.has(item.productId) || takenIds.has(item.id)) continue
    takenProductIds.add(item.productId)
    takenIds.add(item.id)
    restored.push(item)
  }
  return [...kept, ...restored]
}

export function reachability(plan: FloorPlan): ReachabilityProblem[] {
  const problems: ReachabilityProblem[] = []

  if (!plan.entrance) problems.push({ type: 'entrance-missing' })
  if (!plan.checkout) problems.push({ type: 'checkout-missing' })

  if (!plan.entrance) {
    for (const shelf of plan.shelves) {
      if (sectionSides(plan, shelf).length === 0) {
        problems.push({ type: 'shelf-without-side', shelfId: shelf.id, shelfName: shelf.name })
      }
    }
    return problems
  }

  const reachable = reachableCells(plan, plan.entrance)

  if (plan.checkout && !reachable.has(`${plan.checkout.x},${plan.checkout.y}`)) {
    problems.push({ type: 'checkout-unreachable' })
  }

  for (const shelf of plan.shelves) {
    if (sidesReachableFrom(plan, shelf, reachable).length === 0) {
      problems.push({ type: 'shelf-unreachable', shelfId: shelf.id, shelfName: shelf.name })
    }
  }

  return problems
}
