<script setup lang="ts">
import { useElementSize, useMediaQuery } from '@vueuse/core'
import { Maximize2, Minus, Plus } from '@lucide/vue'
import { centerOn, clampViewport, MAX_SCALE, MIN_SCALE, panBy, viewBoxFor, zoomAt } from '#shared/utils/viewport'
import type { PlanSize, Viewport } from '#shared/utils/viewport'
import { sections } from '#shared/utils/floorPlan'
import type { FloorPlan as PlanData, Point, Side } from '#shared/utils/floorPlan'
import { shelfInfoLine } from '#shared/utils/planLabels'
import FloorPlanGrid from '~/components/floor-plan/FloorPlanGrid.vue'
import { Button } from '~/components/ui/button'

interface CategoryPlacementView { categoryId: number, categoryName: string, shelfId: number, side: Side, part: number }
type StopMarkerState = 'done' | 'skipped' | 'next' | 'open'
interface StopMarker { x: number, y: number, number: number, state?: StopMarkerState }

const props = defineProps<{
  plan: PlanData
  placements?: CategoryPlacementView[]
  routePath?: Point[]
  walkedPath?: Point[]
  stopMarkers?: StopMarker[]
  focus?: Point | null
  pickSection?: boolean
  chosenSection?: { shelfId: number, side: Side, part: number } | null
  storeName?: string
}>()
const emit = defineEmits<{ 'tap-section': [{ shelfId: number, side: Side, part: number }] }>()

const ZOOM_STEP = 1.5
const TAP_MAX_DELAY_MS = 300
const TAP_MAX_DISTANCE_PX = 24
const DRAG_THRESHOLD_PX = 10
const FOLLOW_DURATION_MS = 300
const WHEEL_ZOOM_DIVISOR = 200

const container = ref<HTMLElement | null>(null)
const { width: containerWidth } = useElementSize(container)
const prefersReducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')

const cellSize = computed(() => containerWidth.value === 0 ? 24 : Math.min(36, containerWidth.value / props.plan.columns))
const planSize = computed<PlanSize>(() => ({ width: props.plan.columns * cellSize.value, height: props.plan.rows * cellSize.value }))

const viewport = ref<Viewport>({ scale: MIN_SCALE, centerX: planSize.value.width / 2, centerY: planSize.value.height / 2 })

watch(planSize, (size, previousSize) => {
  if (previousSize && size.width === previousSize.width && size.height === previousSize.height) return
  if (viewport.value.scale === MIN_SCALE || !previousSize || previousSize.width === 0) {
    viewport.value = clampViewport({ scale: viewport.value.scale, centerX: size.width / 2, centerY: size.height / 2 }, size.width, size.height)
    return
  }
  const ratio = size.width / previousSize.width
  viewport.value = clampViewport({ scale: viewport.value.scale, centerX: viewport.value.centerX * ratio, centerY: viewport.value.centerY * ratio }, size.width, size.height)
})

const viewBox = computed(() => viewBoxFor(viewport.value, planSize.value))

const zoomInDisabled = computed(() => viewport.value.scale >= MAX_SCALE - 0.001)
const zoomOutDisabled = computed(() => viewport.value.scale <= MIN_SCALE + 0.001)

let animationFrame: number | null = null

function cancelAnimation() {
  if (animationFrame !== null) {
    cancelAnimationFrame(animationFrame)
    animationFrame = null
  }
}

function animateTo(target: Viewport, duration = FOLLOW_DURATION_MS) {
  cancelAnimation()
  if (prefersReducedMotion.value) {
    viewport.value = target
    return
  }
  const start = { ...viewport.value }
  const startTime = performance.now()
  function step(now: number) {
    const elapsed = now - startTime
    const progress = Math.min(1, elapsed / duration)
    viewport.value = {
      scale: start.scale + (target.scale - start.scale) * progress,
      centerX: start.centerX + (target.centerX - start.centerX) * progress,
      centerY: start.centerY + (target.centerY - start.centerY) * progress,
    }
    if (progress < 1) animationFrame = requestAnimationFrame(step)
    else animationFrame = null
  }
  animationFrame = requestAnimationFrame(step)
}

function zoomAnchor(): Point {
  if (props.focus) return focusPoint(props.focus)
  return { x: planSize.value.width / 2, y: planSize.value.height / 2 }
}

function zoomInButton() {
  cancelAnimation()
  viewport.value = zoomAt(viewport.value, ZOOM_STEP, zoomAnchor(), planSize.value)
}

function zoomOutButton() {
  cancelAnimation()
  viewport.value = zoomAt(viewport.value, 1 / ZOOM_STEP, zoomAnchor(), planSize.value)
}

function resetButton() {
  animateTo({ scale: MIN_SCALE, centerX: planSize.value.width / 2, centerY: planSize.value.height / 2 })
}

function focusPoint(point: Point): Point {
  return { x: point.x * cellSize.value + cellSize.value / 2, y: point.y * cellSize.value + cellSize.value / 2 }
}

watch(() => props.focus, (focus) => {
  if (!focus || viewport.value.scale <= MIN_SCALE) return
  animateTo(centerOn(viewport.value, focusPoint(focus), planSize.value))
})

function svgElement(): SVGSVGElement | null {
  return container.value?.querySelector('svg') ?? null
}

function toPlanPoint(clientX: number, clientY: number): Point | null {
  const svg = svgElement()
  if (!svg) return null
  const rect = svg.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return null
  const currentViewBox = viewport.value
  const windowWidth = planSize.value.width / currentViewBox.scale
  const windowHeight = planSize.value.height / currentViewBox.scale
  const originX = currentViewBox.centerX - windowWidth / 2
  const originY = currentViewBox.centerY - windowHeight / 2
  const fractionX = (clientX - rect.left) / rect.width
  const fractionY = (clientY - rect.top) / rect.height
  return { x: originX + fractionX * windowWidth, y: originY + fractionY * windowHeight }
}

interface PointerState { id: number, x: number, y: number, startX: number, startY: number, startTime: number, type: string }

const activePointers = new Map<number, PointerState>()
let lastPinchDistance: number | null = null
let lastPinchMidpoint: Point | null = null
let pinchHappened = false
let lastTap: { time: number, x: number, y: number } | null = null
let pendingSectionTap: { shelfId: number, side: Side, part: number } | null = null
let pendingShelfTap: number | null = null

function onSectionTap(location: { shelfId: number, side: Side, part: number }) {
  pendingSectionTap = location
}

const selectedShelfId = ref<number | null>(null)

function onShelfTap(location: { shelfId: number }) {
  pendingShelfTap = location.shelfId
}

const infoLineText = computed(() => {
  if (selectedShelfId.value === null) return null
  const shelf = props.plan.shelves.find(candidate => candidate.id === selectedShelfId.value)
  if (!shelf) return null
  const shelfSections = sections(props.plan).filter(section => section.shelfId === shelf.id)
  const sectionInfos = shelfSections.map(section => ({
    side: section.side,
    part: section.part,
    parts: section.parts,
    categoryNames: (props.placements ?? []).filter(placement => placement.shelfId === section.shelfId && placement.side === section.side && placement.part === section.part).map(placement => placement.categoryName),
  }))
  return shelfInfoLine(shelf.name, sectionInfos)
})

function distanceBetween(a: PointerState, b: PointerState): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function midpointOf(a: PointerState, b: PointerState): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

function twoPointers(): [PointerState, PointerState] | null {
  const values = [...activePointers.values()]
  const first = values[0]
  const second = values[1]
  if (!first || !second) return null
  return [first, second]
}

function handleDoubleTap(point: Point) {
  cancelAnimation()
  if (viewport.value.scale > MIN_SCALE) {
    viewport.value = clampViewport({ scale: MIN_SCALE, centerX: planSize.value.width / 2, centerY: planSize.value.height / 2 }, planSize.value.width, planSize.value.height)
    return
  }
  viewport.value = clampViewport({ scale: 2, centerX: point.x, centerY: point.y }, planSize.value.width, planSize.value.height)
}

function checkDoubleTap(clientX: number, clientY: number) {
  const now = Date.now()
  if (lastTap && now - lastTap.time < TAP_MAX_DELAY_MS && Math.hypot(clientX - lastTap.x, clientY - lastTap.y) < TAP_MAX_DISTANCE_PX) {
    lastTap = null
    const point = toPlanPoint(clientX, clientY)
    if (point) handleDoubleTap(point)
    return
  }
  lastTap = { time: now, x: clientX, y: clientY }
}

function onPointerDown(event: PointerEvent) {
  activePointers.set(event.pointerId, { id: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, startTime: Date.now(), type: event.pointerType })
  if (event.pointerType !== 'touch') container.value?.setPointerCapture(event.pointerId)
  cancelAnimation()
  if (activePointers.size === 2) {
    const pointers = twoPointers()
    if (pointers) {
      lastPinchDistance = distanceBetween(pointers[0], pointers[1])
      lastPinchMidpoint = midpointOf(pointers[0], pointers[1])
      pinchHappened = true
    }
  }
}

function onPointerMove(event: PointerEvent) {
  const state = activePointers.get(event.pointerId)
  if (!state) return
  const previous = { x: state.x, y: state.y }
  state.x = event.clientX
  state.y = event.clientY

  if (activePointers.size === 2) {
    const pointers = twoPointers()
    if (!pointers) return
    const [a, b] = pointers
    const midpoint = midpointOf(a, b)
    const currentDistance = distanceBetween(a, b)
    if (lastPinchMidpoint) panByScreen(midpoint.x - lastPinchMidpoint.x, midpoint.y - lastPinchMidpoint.y)
    const anchor = toPlanPoint(midpoint.x, midpoint.y)
    if (anchor && lastPinchDistance) {
      event.preventDefault()
      const factor = currentDistance / lastPinchDistance
      viewport.value = zoomAt(viewport.value, factor, anchor, planSize.value)
    }
    lastPinchDistance = currentDistance
    lastPinchMidpoint = midpoint
    return
  }

  if (activePointers.size === 1) {
    if (state.type === 'touch' && viewport.value.scale <= MIN_SCALE) return
    const dxScreen = state.x - previous.x
    const dyScreen = state.y - previous.y
    if (dxScreen === 0 && dyScreen === 0) return
    event.preventDefault()
    panByScreen(dxScreen, dyScreen)
  }
}

function panByScreen(dxScreen: number, dyScreen: number) {
  const rect = svgElement()?.getBoundingClientRect()
  if (!rect || rect.width === 0 || rect.height === 0) return
  const windowWidth = planSize.value.width / viewport.value.scale
  const windowHeight = planSize.value.height / viewport.value.scale
  viewport.value = panBy(viewport.value, -dxScreen * (windowWidth / rect.width), -dyScreen * (windowHeight / rect.height), planSize.value)
}

function resetPinch() {
  if (activePointers.size < 2) {
    lastPinchDistance = null
    lastPinchMidpoint = null
  }
}

function onPointerUp(event: PointerEvent) {
  const state = activePointers.get(event.pointerId)
  activePointers.delete(event.pointerId)
  resetPinch()

  if (state && activePointers.size === 0 && !pinchHappened) {
    const moved = Math.hypot(state.x - state.startX, state.y - state.startY)
    const duration = Date.now() - state.startTime
    if (moved < DRAG_THRESHOLD_PX && duration < 500) {
      checkDoubleTap(event.clientX, event.clientY)
      if (pendingSectionTap) emit('tap-section', pendingSectionTap)
      if (pendingShelfTap !== null) selectedShelfId.value = pendingShelfTap
    }
  }
  if (activePointers.size === 0) {
    pinchHappened = false
    pendingSectionTap = null
    pendingShelfTap = null
  }
}

function onPointerCancel(event: PointerEvent) {
  activePointers.delete(event.pointerId)
  resetPinch()
  if (activePointers.size === 0) {
    pinchHappened = false
    pendingSectionTap = null
    pendingShelfTap = null
  }
}

function onWheel(event: WheelEvent) {
  if (!event.ctrlKey && !event.metaKey) return
  event.preventDefault()
  cancelAnimation()
  const point = toPlanPoint(event.clientX, event.clientY)
  if (!point) return
  const factor = Math.min(ZOOM_STEP, Math.max(1 / ZOOM_STEP, Math.exp(-event.deltaY / WHEEL_ZOOM_DIVISOR)))
  viewport.value = zoomAt(viewport.value, factor, point, planSize.value)
}

const touchAction = computed(() => viewport.value.scale > MIN_SCALE ? 'none' : 'pan-y')
</script>

<template>
  <div class="min-w-0">
    <div ref="container" class="relative w-full min-w-0 select-none" :style="{ touchAction }" @pointerdown="onPointerDown" @pointermove="onPointerMove" @pointerup="onPointerUp" @pointercancel="onPointerCancel" @wheel="onWheel">
      <FloorPlanGrid
        :plan="props.plan"
        tool="select"
        :selected="null"
        :readonly="true"
        :placements="props.placements"
        :pick-section="props.pickSection"
        :chosen-override-section="props.chosenSection"
        :route-path="props.routePath"
        :walked-path="props.walkedPath"
        :stop-markers="props.stopMarkers"
        :view-box="viewBox"
        :store-name="props.storeName"
        @tap-section="onSectionTap"
        @shelf-tap="onShelfTap"
      >
        <template #overlay>
          <div class="absolute bottom-2 right-2 flex flex-col gap-1" @pointerdown.stop>
            <Button variant="outline" size="icon" class="size-11" aria-label="Vergrößern" :disabled="zoomInDisabled" @click="zoomInButton">
              <Plus class="size-4" />
            </Button>
            <Button variant="outline" size="icon" class="size-11" aria-label="Verkleinern" :disabled="zoomOutDisabled" @click="zoomOutButton">
              <Minus class="size-4" />
            </Button>
            <Button variant="outline" size="icon" class="size-11" aria-label="Ganzer Plan" :disabled="zoomOutDisabled" @click="resetButton">
              <Maximize2 class="size-4" />
            </Button>
          </div>
        </template>
      </FloorPlanGrid>
    </div>
    <div v-if="!props.pickSection" class="mt-2 flex h-11 items-center overflow-x-auto whitespace-nowrap rounded-md border border-line bg-surface-raised px-3 text-small">
      <p v-if="infoLineText">
        {{ infoLineText }}
      </p>
      <p v-else class="text-muted-foreground">
        Tippe auf ein Regal für Details.
      </p>
    </div>
  </div>
</template>
