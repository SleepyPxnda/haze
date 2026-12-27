export interface Viewport {
  scale: number
  centerX: number
  centerY: number
}

export interface PlanSize {
  width: number
  height: number
}

export interface ScaleRange {
  minScale: number
  maxScale: number
  keepVisible?: number
}

export const MIN_SCALE = 1
export const MAX_SCALE = 4

const defaultRange: ScaleRange = { minScale: MIN_SCALE, maxScale: MAX_SCALE }

function clampCenter(center: number, windowSize: number, planSize: number, keepVisible?: number): number {
  if (keepVisible !== undefined) {
    const visible = Math.min(windowSize, planSize) * keepVisible
    return Math.min(planSize + windowSize / 2 - visible, Math.max(visible - windowSize / 2, center))
  }
  if (windowSize >= planSize) return planSize / 2
  const half = windowSize / 2
  return Math.min(planSize - half, Math.max(half, center))
}

export function clampViewport(viewport: Viewport, planWidth: number, planHeight: number, range: ScaleRange = defaultRange): Viewport {
  const scale = Math.min(range.maxScale, Math.max(range.minScale, viewport.scale))
  const windowWidth = planWidth / scale
  const windowHeight = planHeight / scale
  return {
    scale,
    centerX: clampCenter(viewport.centerX, windowWidth, planWidth, range.keepVisible),
    centerY: clampCenter(viewport.centerY, windowHeight, planHeight, range.keepVisible),
  }
}

export function zoomAt(viewport: Viewport, factor: number, point: { x: number, y: number }, size: PlanSize, range: ScaleRange = defaultRange): Viewport {
  const targetScale = Math.min(range.maxScale, Math.max(range.minScale, viewport.scale * factor))
  const appliedFactor = targetScale / viewport.scale
  const centerX = point.x + (viewport.centerX - point.x) / appliedFactor
  const centerY = point.y + (viewport.centerY - point.y) / appliedFactor
  return clampViewport({ scale: targetScale, centerX, centerY }, size.width, size.height, range)
}

export function panBy(viewport: Viewport, dx: number, dy: number, size: PlanSize, range: ScaleRange = defaultRange): Viewport {
  return clampViewport({ ...viewport, centerX: viewport.centerX + dx, centerY: viewport.centerY + dy }, size.width, size.height, range)
}

export function centerOn(viewport: Viewport, point: { x: number, y: number }, size: PlanSize, range: ScaleRange = defaultRange): Viewport {
  return clampViewport({ ...viewport, centerX: point.x, centerY: point.y }, size.width, size.height, range)
}

export function rescaleViewport(viewport: Viewport, previousSize: PlanSize, size: PlanSize): Viewport {
  return {
    scale: viewport.scale,
    centerX: viewport.centerX * (size.width / previousSize.width),
    centerY: viewport.centerY * (size.height / previousSize.height),
  }
}

export function viewBoxFor(viewport: Viewport, size: PlanSize): string {
  const width = size.width / viewport.scale
  const height = size.height / viewport.scale
  const x = viewport.centerX - width / 2
  const y = viewport.centerY - height / 2
  return `${x} ${y} ${width} ${height}`
}
