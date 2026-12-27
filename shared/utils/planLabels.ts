import type { Side } from '#shared/utils/floorPlan'

const sideLabels: Record<Side, string> = {
  top: 'oben',
  bottom: 'unten',
  left: 'links',
  right: 'rechts',
}

export function fitLabel(text: string, availableLength: number, charWidth: number): string {
  if (text.length === 0 || availableLength <= 0 || charWidth <= 0) return ''
  const maxChars = Math.max(1, Math.floor(availableLength / charWidth))
  if (text.length <= maxChars) return text
  if (maxChars === 1) return '…'
  return `${text.slice(0, maxChars - 1)}…`
}

export interface ShelfLabel {
  name: string
  count: string
}

export function shelfLabel(name: string, productCount: number, availableLength: number, charWidth: number): ShelfLabel {
  const count = productCount > 0 ? `(${productCount})` : ''
  const countLength = count.length * charWidth
  if (count === '' || countLength > availableLength) return { name: fitLabel(name, availableLength, charWidth), count: '' }
  const nameLength = availableLength - countLength - charWidth
  return { name: nameLength < charWidth ? '' : fitLabel(name, nameLength, charWidth), count }
}

export function productCountByShelf(places: { productId: number, shelfId: number }[], countedProductIds?: ReadonlySet<number>): Map<number, number> {
  const counts = new Map<number, number>()
  for (const place of places) {
    if (countedProductIds && !countedProductIds.has(place.productId)) continue
    counts.set(place.shelfId, (counts.get(place.shelfId) ?? 0) + 1)
  }
  return counts
}

export interface MarkerPosition {
  x: number
  y: number
  axis?: 'x' | 'y'
}

export interface SpreadMarker extends MarkerPosition {
  anchorX: number
  anchorY: number
}

export function spreadMarkers(markers: MarkerPosition[], diameter: number): SpreadMarker[] {
  const count = markers.length
  const parents = Array.from({ length: count }, (_, index) => index)

  function find(index: number): number {
    let current = index
    while (parents[current] !== current) current = parents[current] as number
    return current
  }

  function union(first: number, second: number): void {
    const firstRoot = find(first)
    const secondRoot = find(second)
    if (firstRoot !== secondRoot) parents[firstRoot] = secondRoot
  }

  for (let first = 0; first < count; first++) {
    for (let second = first + 1; second < count; second++) {
      const a = markers[first] as MarkerPosition
      const b = markers[second] as MarkerPosition
      if (Math.hypot(a.x - b.x, a.y - b.y) < diameter) union(first, second)
    }
  }

  const groups = new Map<number, number[]>()
  for (let index = 0; index < count; index++) {
    const root = find(index)
    const group = groups.get(root) ?? []
    group.push(index)
    groups.set(root, group)
  }

  const result: SpreadMarker[] = markers.map(marker => ({ x: marker.x, y: marker.y, anchorX: marker.x, anchorY: marker.y }))

  for (const indices of groups.values()) {
    if (indices.length <= 1) continue
    const sortedIndices = [...indices].sort((first, second) => first - second)
    const centerX = sortedIndices.reduce((sum, index) => sum + (markers[index] as MarkerPosition).x, 0) / sortedIndices.length
    const centerY = sortedIndices.reduce((sum, index) => sum + (markers[index] as MarkerPosition).y, 0) / sortedIndices.length
    const offsetStart = -((sortedIndices.length - 1) * diameter) / 2
    const vertical = (markers[sortedIndices[0] as number] as MarkerPosition).axis === 'y'
    sortedIndices.forEach((originalIndex, position) => {
      const marker = markers[originalIndex] as MarkerPosition
      const offset = offsetStart + position * diameter
      result[originalIndex] = {
        x: vertical ? centerX : centerX + offset,
        y: vertical ? centerY + offset : centerY,
        anchorX: marker.x,
        anchorY: marker.y,
      }
    })
  }

  return result
}

export interface ShelfSectionInfo {
  side: Side
  part: number
  parts: number
  productNames: string[]
}

export function shelfInfoLine(shelfName: string, sectionInfos: ShelfSectionInfo[]): string {
  const withProducts = sectionInfos.filter(info => info.productNames.length > 0)
  if (withProducts.length === 0) return shelfName
  const parts = withProducts.map((info) => {
    const location = info.parts > 1 ? `${sideLabels[info.side]}, ${info.part}. Teil` : sideLabels[info.side]
    const names = [...info.productNames].sort((first, second) => first.localeCompare(second, 'de', { sensitivity: 'accent' }))
    return `${location} – ${names.join(', ')}`
  })
  return `${shelfName}: ${parts.join('; ')}`
}
