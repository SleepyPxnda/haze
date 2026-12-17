import type { FloorPlan, Side } from './floorPlan'
import { sectionKey, sections } from './floorPlan'

export interface PlacementLocation {
  shelfId: number
  side: Side
  part: number
}

export function stalePlacements<Placement extends PlacementLocation>(plan: FloorPlan, placements: Placement[]): Placement[] {
  const validKeys = new Set(sections(plan).map(sectionKey))
  return placements.filter(placement => !validKeys.has(sectionKey(placement)))
}

export function unreachablePlacements<Placement extends PlacementLocation>(plan: FloorPlan, placements: Placement[]): Placement[] {
  const sectionsByKey = new Map(sections(plan).map(section => [sectionKey(section), section]))
  return placements.filter((placement) => {
    const section = sectionsByKey.get(sectionKey(placement))
    return section?.reachable === false
  })
}

export function prunedToast(removedPlaces: number): string | null {
  if (removedPlaces === 0) return null
  return removedPlaces === 1 ? '1 Platz entfernt.' : `${removedPlaces} Plätze entfernt.`
}
