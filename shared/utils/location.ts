import type { FloorPlan, Section } from './floorPlan'
import { findSection } from './floorPlan'
import type { PlacementLocation } from './placements'

export interface LocatableProduct {
  id: number
  categoryId: number | null
}

export interface CategoryPlacement extends PlacementLocation {
  categoryId: number
}

export interface ProductOverride extends PlacementLocation {
  productId: number
}

export function locateProduct(product: LocatableProduct, plan: FloorPlan, placements: CategoryPlacement[], overrides: ProductOverride[] = []): Section | null {
  const override = overrides.find(candidate => candidate.productId === product.id)
  if (override) return findSection(plan, override)

  if (product.categoryId === null) return null
  const placement = placements.find(candidate => candidate.categoryId === product.categoryId)
  if (!placement) return null
  return findSection(plan, placement)
}
