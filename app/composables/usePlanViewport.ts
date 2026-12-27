import { MIN_SCALE, centerOn, clampViewport, panBy, rescaleViewport, viewBoxFor, zoomAt } from '#shared/utils/viewport'
import type { PlanSize, Viewport } from '#shared/utils/viewport'

export const EDITOR_MIN_SCALE = 0.5
export const EDITOR_MAX_SCALE = 4
export const EDITOR_KEEP_VISIBLE = 0.25

export function usePlanViewport(planSize: Ref<PlanSize>) {
  const range = { minScale: EDITOR_MIN_SCALE, maxScale: EDITOR_MAX_SCALE, keepVisible: EDITOR_KEEP_VISIBLE }
  const viewport = ref<Viewport>({ scale: MIN_SCALE, centerX: planSize.value.width / 2, centerY: planSize.value.height / 2 })

  const viewBox = computed(() => viewBoxFor(viewport.value, planSize.value))
  const zoomPercent = computed(() => Math.round(viewport.value.scale * 100))

  function resetToFit() {
    viewport.value = clampViewport({ scale: MIN_SCALE, centerX: planSize.value.width / 2, centerY: planSize.value.height / 2 }, planSize.value.width, planSize.value.height, range)
  }

  function zoomAtPoint(factor: number, point: { x: number, y: number }) {
    viewport.value = zoomAt(viewport.value, factor, point, planSize.value, range)
  }

  function zoomIn() {
    zoomAtPoint(1.25, { x: viewport.value.centerX, y: viewport.value.centerY })
  }

  function zoomOut() {
    zoomAtPoint(1 / 1.25, { x: viewport.value.centerX, y: viewport.value.centerY })
  }

  function pan(dx: number, dy: number) {
    viewport.value = panBy(viewport.value, dx, dy, planSize.value, range)
  }

  function center(point: { x: number, y: number }) {
    viewport.value = centerOn(viewport.value, point, planSize.value, range)
  }

  watch(planSize, (size, previousSize) => {
    if (previousSize && size.width === previousSize.width && size.height === previousSize.height) return
    if (!previousSize || previousSize.width === 0 || previousSize.height === 0) {
      resetToFit()
      return
    }
    viewport.value = clampViewport(rescaleViewport(viewport.value, previousSize, size), size.width, size.height, range)
  })

  return { viewport, viewBox, zoomPercent, resetToFit, zoomAtPoint, zoomIn, zoomOut, pan, center, range, MAX_SCALE: EDITOR_MAX_SCALE, MIN_SCALE: EDITOR_MIN_SCALE }
}
