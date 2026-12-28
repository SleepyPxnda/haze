import type { Rectangle } from './floorPlan'

export const shelfColors = ['blue', 'lime', 'violet', 'teal', 'pink', 'green', 'sky', 'sand'] as const

export type ShelfColor = typeof shelfColors[number]

export interface ColorableShelf extends Rectangle {
  id: number
}

function gapBetween(first: Rectangle, second: Rectangle): number {
  const horizontal = Math.max(0, first.x - (second.x + second.width), second.x - (first.x + first.width))
  const vertical = Math.max(0, first.y - (second.y + second.height), second.y - (first.y + first.height))
  return Math.hypot(horizontal, vertical)
}

export function assignShelfColors(shelves: ColorableShelf[]): Map<number, ShelfColor> {
  const inCreationOrder = [...shelves].sort((first, second) => first.id - second.id)
  const shelvesByColor = shelfColors.map(color => ({ color, members: [] as ColorableShelf[] }))
  const assigned = new Map<number, ShelfColor>()

  for (const shelf of inCreationOrder) {
    let widestGap = -1
    let chosen = shelvesByColor[0]
    for (const candidate of shelvesByColor) {
      const nearestGap = Math.min(...candidate.members.map(member => gapBetween(shelf, member)))
      if (nearestGap > widestGap) {
        widestGap = nearestGap
        chosen = candidate
      }
    }
    if (!chosen) continue
    chosen.members.push(shelf)
    assigned.set(shelf.id, chosen.color)
  }

  return assigned
}
