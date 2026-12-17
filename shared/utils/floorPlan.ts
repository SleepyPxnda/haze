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

export function nextShelfNameForPlan(plan: Pick<FloorPlan, 'shelves'>): string {
  return nextShelfName(plan.shelves.map(shelf => shelf.name))
}

export type ElementKind = 'shelf' | 'wall' | 'entrance' | 'checkout'

export interface ElementReference {
  kind: ElementKind
  id: number
}

export interface IgnoredElements {
  shelfIds?: number[]
  wallIds?: number[]
  ignoreEntrance?: boolean
  ignoreCheckout?: boolean
}

export function rectFits(plan: Pick<FloorPlan, 'columns' | 'rows' | 'entrance' | 'checkout' | 'shelves' | 'walls'>, rectangle: Rectangle, ignored: IgnoredElements = {}): boolean {
  if (!fitsInGrid(rectangle, plan.columns, plan.rows)) return false
  const ignoredShelfIds = new Set(ignored.shelfIds ?? [])
  const ignoredWallIds = new Set(ignored.wallIds ?? [])
  if (!ignored.ignoreEntrance && plan.entrance && rectangleContainsPoint(rectangle, plan.entrance)) return false
  if (!ignored.ignoreCheckout && plan.checkout && rectangleContainsPoint(rectangle, plan.checkout)) return false
  if (plan.shelves.some(shelf => !ignoredShelfIds.has(shelf.id) && rectanglesOverlap(shelf, rectangle))) return false
  return !plan.walls.some(wall => !ignoredWallIds.has(wall.id) && rectanglesOverlap(wall, rectangle))
}

function rectangleOf(kind: ElementKind, plan: FloorPlan, id: number): Rectangle | null {
  if (kind === 'shelf') return plan.shelves.find(shelf => shelf.id === id) ?? null
  if (kind === 'wall') return plan.walls.find(wall => wall.id === id) ?? null
  if (kind === 'entrance') return plan.entrance ? { ...plan.entrance, width: 1, height: 1 } : null
  return plan.checkout ? { ...plan.checkout, width: 1, height: 1 } : null
}

export interface MoveSelectionResult {
  moved: boolean
  plan: FloorPlan
}

export function moveSelection(plan: FloorPlan, elements: ElementReference[], dx: number, dy: number): MoveSelectionResult {
  const selectedShelfIds = elements.filter(element => element.kind === 'shelf').map(element => element.id)
  const selectedWallIds = elements.filter(element => element.kind === 'wall').map(element => element.id)
  const movesEntrance = elements.some(element => element.kind === 'entrance')
  const movesCheckout = elements.some(element => element.kind === 'checkout')

  const ignored: IgnoredElements = {
    shelfIds: selectedShelfIds,
    wallIds: selectedWallIds,
    ignoreEntrance: movesEntrance,
    ignoreCheckout: movesCheckout,
  }

  for (const element of elements) {
    const rectangle = rectangleOf(element.kind, plan, element.id)
    if (!rectangle) continue
    const moved = { x: rectangle.x + dx, y: rectangle.y + dy, width: rectangle.width, height: rectangle.height }
    if (!rectFits(plan, moved, ignored)) return { moved: false, plan }
  }

  const movedPlan: FloorPlan = {
    ...plan,
    entrance: movesEntrance && plan.entrance ? { x: plan.entrance.x + dx, y: plan.entrance.y + dy } : plan.entrance,
    checkout: movesCheckout && plan.checkout ? { x: plan.checkout.x + dx, y: plan.checkout.y + dy } : plan.checkout,
    shelves: plan.shelves.map(shelf => selectedShelfIds.includes(shelf.id) ? { ...shelf, x: shelf.x + dx, y: shelf.y + dy } : shelf),
    walls: plan.walls.map(wall => selectedWallIds.includes(wall.id) ? { ...wall, x: wall.x + dx, y: wall.y + dy } : wall),
  }

  return { moved: true, plan: movedPlan }
}

export function rotateSide(side: Side): Side {
  const rotation: Record<Side, Side> = { top: 'right', right: 'bottom', bottom: 'left', left: 'top' }
  return rotation[side]
}

export function rotateShelf(shelf: ShelfRectangle): ShelfRectangle {
  const sides: Partial<Record<Side, number>> = {}
  for (const side of (['top', 'right', 'bottom', 'left'] as const)) {
    const value = shelf.sides[side]
    if (value !== undefined) sides[rotateSide(side)] = value
  }
  return { ...shelf, width: shelf.height, height: shelf.width, sides }
}

interface SectionReference {
  shelfId: number
  side: Side
  part: number
}

export function rotatedSectionLocation<Item extends { side: Side, part: number }>(item: Item, shelf: Pick<ShelfRectangle, 'x' | 'y' | 'width' | 'height' | 'sides'>): Item {
  const parts = Math.min(shelf.sides[item.side] ?? 1, maxPartsForSide(sideLength(shelf, item.side)))
  const countsBackwards = item.side === 'left' || item.side === 'right'
  return { ...item, side: rotateSide(item.side), part: countsBackwards ? parts + 1 - item.part : item.part }
}

export function withoutStaleSections<Snapshot extends SnapshotGeometry & { placements: SectionReference[], overrides: SectionReference[] }>(snapshot: Snapshot): { snapshot: Snapshot, removedPlacements: number, removedExceptions: number } {
  const validKeys = new Set(sections(snapshotFloorPlan(snapshot)).map(sectionKey))
  const placements = snapshot.placements.filter(item => validKeys.has(sectionKey(item)))
  const overrides = snapshot.overrides.filter(item => validKeys.has(sectionKey(item)))
  return {
    snapshot: { ...snapshot, placements, overrides },
    removedPlacements: snapshot.placements.length - placements.length,
    removedExceptions: snapshot.overrides.length - overrides.length,
  }
}

export function straightWallRect(start: Point, end: Point): Rectangle {
  const dx = end.x - start.x
  const dy = end.y - start.y
  if (Math.abs(dx) >= Math.abs(dy)) {
    return { x: Math.min(start.x, end.x), y: start.y, width: Math.abs(dx) + 1, height: 1 }
  }
  return { x: start.x, y: Math.min(start.y, end.y), width: 1, height: Math.abs(dy) + 1 }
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
