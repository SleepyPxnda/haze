import type { FloorPlan, Section } from './floorPlan'
import { findSection } from './floorPlan'

export interface ProductPlace {
  productId: number
  shelfId: number
  side: 'top' | 'bottom' | 'left' | 'right'
  part: number
}

export function locateProduct(productId: number, plan: FloorPlan, places: ProductPlace[]): Section | null {
  const place = places.find(candidate => candidate.productId === productId)
  if (!place) return null
  return findSection(plan, place)
}
