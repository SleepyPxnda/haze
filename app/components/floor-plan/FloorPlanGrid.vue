<script setup lang="ts">
import { useElementSize } from '@vueuse/core'
import { DoorOpen, ShoppingCart, X } from '@lucide/vue'
import { sectionSides, shelfPlacementIsValid, splitSide } from '#shared/utils/floorPlan'
import type { FloorPlan as PlanData, Point, ShelfRectangle as ShelfRect } from '#shared/utils/floorPlan'

type Tool = 'draw' | 'select' | 'entrance' | 'checkout'
type ResizeHandle = 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se'

const props = defineProps<{ plan: PlanData, tool: Tool, selectedShelfId: number | null, readonly?: boolean }>()
const emit = defineEmits<{
  'create-shelf': [{ x: number, y: number, width: number, height: number }]
  'move-shelf': [{ id: number, x: number, y: number }]
  'resize-shelf': [{ id: number, x: number, y: number, width: number, height: number }]
  'select-shelf': [number | null]
  'set-entrance': [Point]
  'set-checkout': [Point]
}>()

const container = ref<HTMLElement | null>(null)
const { width: containerWidth } = useElementSize(container)

const cellSize = computed(() => {
  if (containerWidth.value === 0) return 24
  const fitted = containerWidth.value / props.plan.columns
  if (props.readonly) return Math.min(36, fitted)
  return Math.max(14, Math.min(36, Math.floor(fitted)))
})

const svgWidth = computed(() => props.plan.columns * cellSize.value)
const svgHeight = computed(() => props.plan.rows * cellSize.value)

interface DraftRect { x: number, y: number, width: number, height: number, invalid: boolean }

const draftRect = ref<DraftRect | null>(null)
const flashRect = ref<DraftRect | null>(null)
let flashTimeout: ReturnType<typeof setTimeout> | undefined

type DragState
  = { mode: 'draw', startX: number, startY: number }
    | { mode: 'move', shelfId: number, offsetX: number, offsetY: number, shelf: ShelfRect }
    | { mode: 'resize', shelfId: number, handle: ResizeHandle, shelf: ShelfRect }

const drag = ref<DragState | null>(null)

function cellFromEvent(event: PointerEvent): Point {
  const svg = container.value?.querySelector('svg')
  const rect = svg?.getBoundingClientRect()
  if (!rect) return { x: 0, y: 0 }
  const x = Math.floor((event.clientX - rect.left) / cellSize.value)
  const y = Math.floor((event.clientY - rect.top) / cellSize.value)
  return {
    x: Math.min(Math.max(x, 0), props.plan.columns - 1),
    y: Math.min(Math.max(y, 0), props.plan.rows - 1),
  }
}

function shelvesExcept(id: number) {
  return props.plan.shelves.filter(shelf => shelf.id !== id)
}

function showFlash(rect: DraftRect) {
  flashRect.value = rect
  clearTimeout(flashTimeout)
  flashTimeout = setTimeout(() => { flashRect.value = null }, 600)
}

function onBackgroundPointerDown(event: PointerEvent) {
  if (props.readonly) return
  const cell = cellFromEvent(event)
  if (props.tool === 'draw') {
    drag.value = { mode: 'draw', startX: cell.x, startY: cell.y }
    draftRect.value = { x: cell.x, y: cell.y, width: 1, height: 1, invalid: false }
    ;(event.target as Element).setPointerCapture?.(event.pointerId)
  }
  else if (props.tool === 'entrance' || props.tool === 'checkout') {
    const rectangle = { x: cell.x, y: cell.y, width: 1, height: 1 }
    const basis = { ...props.plan, entrance: props.tool === 'entrance' ? null : props.plan.entrance, checkout: props.tool === 'checkout' ? null : props.plan.checkout }
    if (shelfPlacementIsValid(basis, rectangle)) {
      if (props.tool === 'entrance') emit('set-entrance', cell)
      else emit('set-checkout', cell)
    }
    else {
      showFlash({ ...rectangle, invalid: true })
    }
  }
  else if (props.tool === 'select') {
    emit('select-shelf', null)
  }
}

function onShelfPointerDown(event: PointerEvent, shelf: ShelfRect) {
  if (props.readonly) return
  if (props.tool !== 'select') return
  event.stopPropagation()
  emit('select-shelf', shelf.id)
  const cell = cellFromEvent(event)
  drag.value = { mode: 'move', shelfId: shelf.id, offsetX: cell.x - shelf.x, offsetY: cell.y - shelf.y, shelf }
  draftRect.value = { x: shelf.x, y: shelf.y, width: shelf.width, height: shelf.height, invalid: false }
  ;(event.target as Element).setPointerCapture?.(event.pointerId)
}

function onHandlePointerDown(event: PointerEvent, shelf: ShelfRect, handle: ResizeHandle) {
  if (props.readonly) return
  event.stopPropagation()
  drag.value = { mode: 'resize', shelfId: shelf.id, handle, shelf }
  draftRect.value = { x: shelf.x, y: shelf.y, width: shelf.width, height: shelf.height, invalid: false }
  ;(event.target as Element).setPointerCapture?.(event.pointerId)
}

function applyResize(shelf: ShelfRect, handle: ResizeHandle, cell: Point) {
  let { x, y, width, height } = shelf
  if (handle.includes('n')) {
    const bottom = y + height
    y = Math.min(cell.y, bottom - 1)
    height = bottom - y
  }
  if (handle.includes('s')) {
    height = Math.max(1, cell.y - y + 1)
  }
  if (handle.includes('w')) {
    const right = x + width
    x = Math.min(cell.x, right - 1)
    width = right - x
  }
  if (handle.includes('e')) {
    width = Math.max(1, cell.x - x + 1)
  }
  return { x: Math.max(0, x), y: Math.max(0, y), width, height }
}

function onPointerMove(event: PointerEvent) {
  const state = drag.value
  if (!state) return
  const cell = cellFromEvent(event)

  if (state.mode === 'draw') {
    const x = Math.min(state.startX, cell.x)
    const y = Math.min(state.startY, cell.y)
    const width = Math.abs(cell.x - state.startX) + 1
    const height = Math.abs(cell.y - state.startY) + 1
    const rectangle = { x, y, width, height }
    draftRect.value = { ...rectangle, invalid: !shelfPlacementIsValid(props.plan, rectangle) }
  }
  else if (state.mode === 'move') {
    const x = Math.max(0, cell.x - state.offsetX)
    const y = Math.max(0, cell.y - state.offsetY)
    const rectangle = { x, y, width: state.shelf.width, height: state.shelf.height }
    const basis = { ...props.plan, shelves: shelvesExcept(state.shelfId) }
    draftRect.value = { ...rectangle, invalid: !shelfPlacementIsValid(basis, rectangle) }
  }
  else if (state.mode === 'resize') {
    const rectangle = applyResize(state.shelf, state.handle, cell)
    const basis = { ...props.plan, shelves: shelvesExcept(state.shelfId) }
    draftRect.value = { ...rectangle, invalid: !shelfPlacementIsValid(basis, rectangle) }
  }
}

function onPointerUp() {
  const state = drag.value
  const rect = draftRect.value
  drag.value = null
  draftRect.value = null
  if (!state || !rect) return

  if (rect.invalid) {
    showFlash(rect)
    return
  }

  if (state.mode !== 'draw' && rect.x === state.shelf.x && rect.y === state.shelf.y && rect.width === state.shelf.width && rect.height === state.shelf.height) {
    return
  }

  if (state.mode === 'draw') {
    emit('create-shelf', { x: rect.x, y: rect.y, width: rect.width, height: rect.height })
  }
  else if (state.mode === 'move') {
    emit('move-shelf', { id: state.shelfId, x: rect.x, y: rect.y })
  }
  else if (state.mode === 'resize') {
    emit('resize-shelf', { id: state.shelfId, x: rect.x, y: rect.y, width: rect.width, height: rect.height })
  }
}

interface SectionBoundary { x1: number, y1: number, x2: number, y2: number }

const tickLength = computed(() => Math.max(6, cellSize.value / 2))

const gridLines = computed(() => [
  ...Array.from({ length: props.plan.columns - 1 }, (_, index) => ({ x1: (index + 1) * cellSize.value, y1: 0, x2: (index + 1) * cellSize.value, y2: svgHeight.value })),
  ...Array.from({ length: props.plan.rows - 1 }, (_, index) => ({ x1: 0, y1: (index + 1) * cellSize.value, x2: svgWidth.value, y2: (index + 1) * cellSize.value })),
])

function sectionBoundaries(shelf: ShelfRect): SectionBoundary[] {
  const facingSides = sectionSides(props.plan, shelf)
  const boundaries: SectionBoundary[] = []
  for (const side of (['top', 'bottom', 'left', 'right'] as const)) {
    const parts = shelf.sides[side] ?? 1
    if (parts <= 1 || !facingSides.includes(side)) continue
    const length = side === 'top' || side === 'bottom' ? shelf.width : shelf.height
    const sizes = splitSide(length, parts)
    let offset = 0
    for (let index = 0; index < sizes.length - 1; index++) {
      offset += sizes[index] ?? 0
      if (side === 'top') {
        const x = (shelf.x + offset) * cellSize.value
        boundaries.push({ x1: x, y1: shelf.y * cellSize.value, x2: x, y2: shelf.y * cellSize.value + tickLength.value })
      }
      else if (side === 'bottom') {
        const x = (shelf.x + offset) * cellSize.value
        const y = (shelf.y + shelf.height) * cellSize.value
        boundaries.push({ x1: x, y1: y - tickLength.value, x2: x, y2: y })
      }
      else if (side === 'left') {
        const y = (shelf.y + offset) * cellSize.value
        boundaries.push({ x1: shelf.x * cellSize.value, y1: y, x2: shelf.x * cellSize.value + tickLength.value, y2: y })
      }
      else {
        const y = (shelf.y + offset) * cellSize.value
        const x = (shelf.x + shelf.width) * cellSize.value
        boundaries.push({ x1: x - tickLength.value, y1: y, x2: x, y2: y })
      }
    }
  }
  return boundaries
}

const handles: ResizeHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']

function handlePosition(shelf: ShelfRect, handle: ResizeHandle) {
  const left = shelf.x * cellSize.value
  const top = shelf.y * cellSize.value
  const width = shelf.width * cellSize.value
  const height = shelf.height * cellSize.value
  const positions: Record<ResizeHandle, Point> = {
    nw: { x: left, y: top },
    n: { x: left + width / 2, y: top },
    ne: { x: left + width, y: top },
    e: { x: left + width, y: top + height / 2 },
    se: { x: left + width, y: top + height },
    s: { x: left + width / 2, y: top + height },
    sw: { x: left, y: top + height },
    w: { x: left, y: top + height / 2 },
  }
  return positions[handle]
}
</script>

<template>
  <div ref="container" class="w-full min-w-0 select-none" :class="props.readonly ? '' : 'touch-none overflow-x-auto'">
    <svg
      :width="svgWidth"
      :height="svgHeight"
      :viewBox="`0 0 ${svgWidth} ${svgHeight}`"
      class="rounded-md border border-line bg-surface"
      @pointerdown="onBackgroundPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
    >
      <line
        v-for="(gridLine, index) in gridLines"
        :key="`grid-${index}`"
        :x1="gridLine.x1"
        :y1="gridLine.y1"
        :x2="gridLine.x2"
        :y2="gridLine.y2"
        class="pointer-events-none stroke-line"
        stroke-width="0.5"
      />
      <rect
        v-for="shelf in props.plan.shelves"
        :key="shelf.id"
        :x="shelf.x * cellSize"
        :y="shelf.y * cellSize"
        :width="shelf.width * cellSize"
        :height="shelf.height * cellSize"
        class="fill-surface-overlay stroke-line-strong"
        :class="{ 'stroke-tool': shelf.id === props.selectedShelfId }"
        stroke-width="1.5"
        rx="3"
        @pointerdown="(event) => onShelfPointerDown(event, shelf)"
      />
      <text
        v-for="shelf in props.plan.shelves"
        :key="`label-${shelf.id}`"
        :x="shelf.x * cellSize + (shelf.width * cellSize) / 2"
        :y="shelf.y * cellSize + (shelf.height * cellSize) / 2"
        text-anchor="middle"
        dominant-baseline="middle"
        class="pointer-events-none fill-ink text-[10px]"
      >
        {{ shelf.name }}
      </text>

      <template v-for="shelf in props.plan.shelves" :key="`sides-${shelf.id}`">
        <line
          v-for="(boundary, index) in sectionBoundaries(shelf)"
          :key="`${shelf.id}-boundary-${index}`"
          :x1="boundary.x1"
          :y1="boundary.y1"
          :x2="boundary.x2"
          :y2="boundary.y2"
          class="pointer-events-none stroke-ink"
          stroke-width="2"
        />
      </template>

      <g v-if="props.plan.entrance">
        <title>Eingang</title>
        <rect
          :x="props.plan.entrance.x * cellSize"
          :y="props.plan.entrance.y * cellSize"
          :width="cellSize"
          :height="cellSize"
          class="fill-tool-subtle stroke-tool"
          stroke-width="1.5"
        />
        <foreignObject :x="props.plan.entrance.x * cellSize" :y="props.plan.entrance.y * cellSize" :width="cellSize" :height="cellSize">
          <div class="flex size-full items-center justify-center text-tool">
            <DoorOpen :size="Math.max(10, cellSize - 8)" />
          </div>
        </foreignObject>
      </g>

      <g v-if="props.plan.checkout">
        <title>Kasse</title>
        <rect
          :x="props.plan.checkout.x * cellSize"
          :y="props.plan.checkout.y * cellSize"
          :width="cellSize"
          :height="cellSize"
          class="fill-tool-subtle stroke-tool"
          stroke-width="1.5"
        />
        <foreignObject :x="props.plan.checkout.x * cellSize" :y="props.plan.checkout.y * cellSize" :width="cellSize" :height="cellSize">
          <div class="flex size-full items-center justify-center text-tool">
            <ShoppingCart :size="Math.max(10, cellSize - 8)" />
          </div>
        </foreignObject>
      </g>

      <rect
        v-if="draftRect"
        :x="draftRect.x * cellSize"
        :y="draftRect.y * cellSize"
        :width="draftRect.width * cellSize"
        :height="draftRect.height * cellSize"
        class="pointer-events-none"
        :class="draftRect.invalid ? 'fill-danger-subtle stroke-danger' : 'fill-tool-subtle stroke-tool'"
        stroke-width="2"
        stroke-dasharray="4"
      />

      <g v-if="flashRect">
        <rect
          :x="flashRect.x * cellSize"
          :y="flashRect.y * cellSize"
          :width="flashRect.width * cellSize"
          :height="flashRect.height * cellSize"
          class="pointer-events-none fill-danger-subtle stroke-danger"
          stroke-width="2"
        />
        <foreignObject :x="flashRect.x * cellSize" :y="flashRect.y * cellSize" :width="flashRect.width * cellSize" :height="flashRect.height * cellSize">
          <div class="flex size-full items-center justify-center text-danger">
            <X :size="Math.max(10, cellSize - 8)" />
          </div>
        </foreignObject>
      </g>

      <template v-if="props.tool === 'select' && props.selectedShelfId !== null">
        <rect
          v-for="handle in handles"
          :key="handle"
          :x="handlePosition(props.plan.shelves.find(shelf => shelf.id === props.selectedShelfId)!, handle).x - 4"
          :y="handlePosition(props.plan.shelves.find(shelf => shelf.id === props.selectedShelfId)!, handle).y - 4"
          width="8"
          height="8"
          class="fill-tool stroke-on-accent"
          stroke-width="1"
          @pointerdown="(event) => onHandlePointerDown(event, props.plan.shelves.find(shelf => shelf.id === props.selectedShelfId)!, handle)"
        />
      </template>
    </svg>
    <div class="mt-2 flex flex-wrap gap-4 text-small text-muted-foreground">
      <span class="flex items-center gap-1.5">
        <DoorOpen class="size-4 text-tool" />
        Eingang
      </span>
      <span class="flex items-center gap-1.5">
        <ShoppingCart class="size-4 text-tool" />
        Kasse
      </span>
    </div>
  </div>
</template>
