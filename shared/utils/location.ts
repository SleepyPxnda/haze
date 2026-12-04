import type { FloorPlan, Section } from './floorPlan'
import { findSection } from './floorPlan'
import type { PlacementLocation } from './placements'

export interface LocatableProduct {
  categoryId: number | null
}

export interface CategoryPlacement extends PlacementLocation {
  categoryId: number
}

export function locateProduct(product: LocatableProduct, plan: FloorPlan, placements: CategoryPlacement[]): Section | null {
  if (product.categoryId === null) return null
  const placement = placements.find(candidate => candidate.categoryId === product.categoryId)
  if (!placement) return null
  return findSection(plan, placement)
}
