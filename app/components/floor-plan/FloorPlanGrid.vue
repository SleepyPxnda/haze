<script setup lang="ts">
import { useElementSize } from '@vueuse/core'
import { DoorOpen, ShoppingCart, X } from '@lucide/vue'
import { aisleGrid, moveSelection, rectangleContainsPoint, rectFits, sectionKey, sectionSides, sections, shelfPlacementIsValid, splitSide, straightWallRect, wallPlacementIsValid } from '#shared/utils/floorPlan'
import type { ElementKind, ElementReference, FloorPlan as PlanData, Point, Rectangle, Section, Side, ShelfRectangle as ShelfRect, WallRectangle as WallRect } from '#shared/utils/floorPlan'
import { fitLabel, sectionLabelText, spreadMarkers } from '#shared/utils/planLabels'
import PlanSelectionBar from '~/components/floor-plan/PlanSelectionBar.vue'
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuShortcut, ContextMenuTrigger } from '~/components/ui/context-menu'

type Tool = 'draw' | 'wall' | 'entrance' | 'checkout' | 'products' | 'hand'
interface ProductPlaceView { productId: number, productName: string, shelfId: number, side: Side, part: number }
interface SectionLocation { shelfId: number, side: Side, part: number }

type StopMarkerState = 'done' | 'skipped' | 'next' | 'open'
interface StopMarker { x: number, y: number, number: number, state?: StopMarkerState }

const props = defineProps<{
  plan: PlanData
  tool?: Tool
  selected?: ElementReference[]
  defaultShelfSize?: { width: number, height: number }
  places?: ProductPlaceView[]
  selectedSection?: SectionLocation | null
  readonly?: boolean
  pickSection?: boolean
  routePath?: Point[]
  walkedPath?: Point[]
  stopMarkers?: StopMarker[]
  viewBox?: string
  storeName?: string
}>()
const emit = defineEmits<{
  'create-shelf': [{ x: number, y: number, width: number, height: number }]
  'create-wall': [{ x: number, y: number, width: number, height: number }]
  'resize-element': [{ kind: 'shelf' | 'wall', id: number, x: number, y: number, width: number, height: number }]
  'move-selection': [{ elements: ElementReference[], dx: number, dy: number }]
  'copy-selection': [{ elements: ElementReference[], dx: number, dy: number }]
  'move-rejected': []
  'set-entrance': [Point]
  'set-checkout': [Point]
  'select': [ElementReference[]]
  'duplicate-selection': []
  'rotate-selection': []
  'delete-selection': []
  'dragging': [boolean]
  'plan-size': [{ width: number, height: number }]
  'tap-section': [{ shelfId: number, side: Side, part: number }]
  'shelf-tap': [{ shelfId: number }]
  'drop-product': [{ shelfId: number, side: Side, part: number, productId: number }]
}>()

const dragOverKey = ref<string | null>(null)

function onSectionDragOver(event: DragEvent, section: Section) {
  if (props.readonly || props.tool !== 'products') return
  if (section.reachable === false) return
  event.preventDefault()
  dragOverKey.value = sectionKey(section)
}

function onSectionDragLeave() {
  dragOverKey.value = null
}

function onSectionDrop(event: DragEvent, section: Section) {
  dragOverKey.value = null
  if (props.readonly || props.tool !== 'products' || section.reachable === false) return
  const raw = event.dataTransfer?.getData('text/plain')
  const productId = raw ? Number(raw) : Number.NaN
  if (!Number.isInteger(productId)) return
  event.preventDefault()
  emit('drop-product', { shelfId: section.shelfId, side: section.side, part: section.part, productId })
}

const selection = computed(() => props.selected ?? [])

function selectionHas(kind: ElementKind, id: number): boolean {
  return selection.value.some(element => element.kind === kind && element.id === id)
}

const container = ref<HTMLElement | null>(null)
const { width: containerWidth, height: containerHeight } = useElementSize(container)
const legend = ref<HTMLElement | null>(null)
const { height: legendHeight } = useElementSize(legend)
const LEGEND_GAP_PX = 8

const cellSize = computed(() => {
  if (props.readonly) {
    if (containerWidth.value === 0) return 24
    return Math.min(36, containerWidth.value / props.plan.columns)
  }
  if (containerWidth.value === 0 || containerHeight.value === 0) return 24
  const fittedWidth = containerWidth.value / props.plan.columns
  const fittedHeight = (containerHeight.value - legendHeight.value - LEGEND_GAP_PX) / props.plan.rows
  return Math.max(12, Math.floor(Math.min(fittedWidth, fittedHeight)))
})

const svgWidth = computed(() => props.plan.columns * cellSize.value)
const svgHeight = computed(() => props.plan.rows * cellSize.value)

watch([svgWidth, svgHeight], ([width, height]) => emit('plan-size', { width, height }), { immediate: true })

interface DraftRect { x: number, y: number, width: number, height: number, invalid: boolean }

const draftRect = ref<DraftRect | null>(null)
const flashRect = ref<DraftRect | null>(null)
let flashTimeout: ReturnType<typeof setTimeout> | undefined

interface MoveOrigin { kind: ElementKind, id: number, rect: Rectangle }
type ResizeHandle = 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se'

type DragState
  = { mode: 'draw', kind: 'shelf' | 'wall', startX: number, startY: number, startClientX: number, startClientY: number, moved: boolean }
    | { mode: 'marquee', startX: number, startY: number }
    | { mode: 'resize', kind: 'shelf' | 'wall', id: number, handle: ResizeHandle, rect: Rectangle }
    | { mode: 'move', elements: ElementReference[], origins: MoveOrigin[], anchorKind: ElementKind, anchorId: number, offsetX: number, offsetY: number, dx: number, dy: number, invalid: boolean, copy: boolean, moved: boolean }

const drag = ref<DragState | null>(null)
const isDragging = computed(() => drag.value !== null)
watch(isDragging, (value) => emit('dragging', value))

function unclampedCellFromEvent(event: PointerEvent): Point {
  const svg = container.value?.querySelector('svg')
  const rect = svg?.getBoundingClientRect()
  if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 }
  const box = viewBoxParts.value
  const fractionX = (event.clientX - rect.left) / rect.width
  const fractionY = (event.clientY - rect.top) / rect.height
  const svgX = box.x + fractionX * box.width
  const svgY = box.y + fractionY * box.height
  return { x: Math.floor(svgX / cellSize.value), y: Math.floor(svgY / cellSize.value) }
}

function cellFromEvent(event: PointerEvent): Point {
  const { x, y } = unclampedCellFromEvent(event)
  return {
    x: Math.min(Math.max(x, 0), props.plan.columns - 1),
    y: Math.min(Math.max(y, 0), props.plan.rows - 1),
  }
}

function startsOutsidePlan(event: PointerEvent): boolean {
  return !rectangleContainsPoint({ x: 0, y: 0, width: props.plan.columns, height: props.plan.rows }, unclampedCellFromEvent(event))
}

function rectangleOf(kind: ElementKind, id: number): Rectangle | null {
  if (kind === 'shelf') return props.plan.shelves.find(shelf => shelf.id === id) ?? null
  if (kind === 'wall') return props.plan.walls.find(wall => wall.id === id) ?? null
  if (kind === 'entrance') return props.plan.entrance ? { ...props.plan.entrance, width: 1, height: 1 } : null
  return props.plan.checkout ? { ...props.plan.checkout, width: 1, height: 1 } : null
}

function showFlash(rect: DraftRect) {
  flashRect.value = rect
  clearTimeout(flashTimeout)
  flashTimeout = setTimeout(() => { flashRect.value = null }, 600)
}

const directTools: Tool[] = ['draw', 'wall', 'entrance', 'checkout']

function isDirectTool(current?: Tool): current is Tool {
  return current !== undefined && directTools.includes(current)
}

function onBackgroundPointerDown(event: PointerEvent) {
  if (props.readonly) return
  if (!isDirectTool(props.tool) || event.button !== 0) return
  const cell = cellFromEvent(event)

  if (event.shiftKey) {
    drag.value = { mode: 'marquee', startX: cell.x, startY: cell.y }
    draftRect.value = { x: cell.x, y: cell.y, width: 1, height: 1, invalid: false }
    ;(event.target as Element).setPointerCapture?.(event.pointerId)
    return
  }

  if (startsOutsidePlan(event)) {
    emit('select', [])
    return
  }

  if (props.tool === 'draw' || props.tool === 'wall') {
    emit('select', [])
    drag.value = { mode: 'draw', kind: props.tool === 'wall' ? 'wall' : 'shelf', startX: cell.x, startY: cell.y, startClientX: event.clientX, startClientY: event.clientY, moved: false }
    draftRect.value = { x: cell.x, y: cell.y, width: 1, height: 1, invalid: false }
    ;(event.target as Element).setPointerCapture?.(event.pointerId)
    return
  }

  if (props.tool === 'entrance' || props.tool === 'checkout') {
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
}

function startElementMove(event: PointerEvent, kind: ElementKind, id: number) {
  const cell = cellFromEvent(event)
  const anchorRect = rectangleOf(kind, id)
  if (!anchorRect) return
  const elements = selection.value
  const origins: MoveOrigin[] = elements
    .map(element => ({ kind: element.kind, id: element.id, rect: rectangleOf(element.kind, element.id) }))
    .filter((origin): origin is MoveOrigin => origin.rect !== null)
  drag.value = {
    mode: 'move',
    elements,
    origins,
    anchorKind: kind,
    anchorId: id,
    offsetX: cell.x - anchorRect.x,
    offsetY: cell.y - anchorRect.y,
    dx: 0,
    dy: 0,
    invalid: false,
    copy: event.altKey,
    moved: false,
  }
  ;(event.target as Element).setPointerCapture?.(event.pointerId)
}

function onElementPointerDown(event: PointerEvent, kind: ElementKind, id: number) {
  if (props.readonly || !isDirectTool(props.tool) || event.button !== 0) return
  event.stopPropagation()

  if (event.shiftKey) {
    const already = selectionHas(kind, id)
    const next = already
      ? selection.value.filter(element => !(element.kind === kind && element.id === id))
      : [...selection.value, { kind, id }]
    emit('select', next)
    return
  }

  const already = selectionHas(kind, id)
  const next = already && selection.value.length > 1 ? selection.value : [{ kind, id }]
  emit('select', next)
  startElementMove(event, kind, id)
}

const resizeHandles: ResizeHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']

const resizeTarget = computed<{ kind: 'shelf' | 'wall', id: number, rect: Rectangle } | null>(() => {
  if (props.readonly || !isDirectTool(props.tool) || selection.value.length !== 1) return null
  const element = selection.value[0]!
  if (element.kind !== 'shelf' && element.kind !== 'wall') return null
  const rect = rectangleOf(element.kind, element.id)
  return rect ? { kind: element.kind, id: element.id, rect } : null
})

function handlePosition(rect: Rectangle, handle: ResizeHandle): Point {
  const left = rect.x * cellSize.value
  const top = rect.y * cellSize.value
  const width = rect.width * cellSize.value
  const height = rect.height * cellSize.value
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

function onHandlePointerDown(event: PointerEvent, handle: ResizeHandle) {
  const target = resizeTarget.value
  if (!target || event.shiftKey || event.button !== 0) return
  event.stopPropagation()
  drag.value = { mode: 'resize', kind: target.kind, id: target.id, handle, rect: { x: target.rect.x, y: target.rect.y, width: target.rect.width, height: target.rect.height } }
  draftRect.value = { ...target.rect, invalid: false }
  ;(event.target as Element).setPointerCapture?.(event.pointerId)
}

function resizedRect(rect: Rectangle, handle: ResizeHandle, cell: Point): Rectangle {
  let { x, y, width, height } = rect
  if (handle.includes('n')) {
    const bottom = y + height
    y = Math.min(cell.y, bottom - 1)
    height = bottom - y
  }
  if (handle.includes('s')) height = Math.max(1, cell.y - y + 1)
  if (handle.includes('w')) {
    const right = x + width
    x = Math.min(cell.x, right - 1)
    width = right - x
  }
  if (handle.includes('e')) width = Math.max(1, cell.x - x + 1)
  return { x, y, width, height }
}

function onShelfPointerDown(event: PointerEvent, shelf: ShelfRect) {
  if (props.readonly) {
    if (!props.pickSection) emit('shelf-tap', { shelfId: shelf.id })
    return
  }
  onElementPointerDown(event, 'shelf', shelf.id)
}

function onWallPointerDown(event: PointerEvent, wall: WallRect) {
  if (props.readonly) return
  onElementPointerDown(event, 'wall', wall.id)
}

function elementsInRect(rect: Rectangle): ElementReference[] {
  const elements: ElementReference[] = []
  for (const shelf of props.plan.shelves) {
    if (rectangleContainsPoint(rect, { x: shelf.x, y: shelf.y }) || rectanglesIntersect(rect, shelf)) elements.push({ kind: 'shelf', id: shelf.id })
  }
  for (const wall of props.plan.walls) {
    if (rectanglesIntersect(rect, wall)) elements.push({ kind: 'wall', id: wall.id })
  }
  if (props.plan.entrance && rectangleContainsPoint(rect, props.plan.entrance)) elements.push({ kind: 'entrance', id: 0 })
  if (props.plan.checkout && rectangleContainsPoint(rect, props.plan.checkout)) elements.push({ kind: 'checkout', id: 0 })
  return elements
}

function rectanglesIntersect(first: Rectangle, second: Rectangle): boolean {
  return !(
    first.x + first.width <= second.x
    || second.x + second.width <= first.x
    || first.y + first.height <= second.y
    || second.y + second.height <= first.y
  )
}

function onPointerMove(event: PointerEvent) {
  const state = drag.value
  if (!state) return
  const cell = cellFromEvent(event)

  if (state.mode === 'draw') {
    if (!state.moved && (Math.abs(event.clientX - state.startClientX) > 3 || Math.abs(event.clientY - state.startClientY) > 3)) {
      state.moved = true
    }
    if (state.kind === 'wall') {
      const rectangle = straightWallRect({ x: state.startX, y: state.startY }, cell)
      draftRect.value = { ...rectangle, invalid: !wallPlacementIsValid(props.plan, rectangle) }
    }
    else {
      const x = Math.min(state.startX, cell.x)
      const y = Math.min(state.startY, cell.y)
      const width = Math.abs(cell.x - state.startX) + 1
      const height = Math.abs(cell.y - state.startY) + 1
      const rectangle = { x, y, width, height }
      draftRect.value = { ...rectangle, invalid: !shelfPlacementIsValid(props.plan, rectangle) }
    }
  }
  else if (state.mode === 'resize') {
    const rectangle = resizedRect(state.rect, state.handle, cell)
    const ignored = state.kind === 'shelf' ? { shelfIds: [state.id] } : { wallIds: [state.id] }
    draftRect.value = { ...rectangle, invalid: !rectFits(props.plan, rectangle, ignored) }
  }
  else if (state.mode === 'marquee') {
    const x = Math.min(state.startX, cell.x)
    const y = Math.min(state.startY, cell.y)
    const width = Math.abs(cell.x - state.startX) + 1
    const height = Math.abs(cell.y - state.startY) + 1
    draftRect.value = { x, y, width, height, invalid: false }
  }
  else if (state.mode === 'move') {
    const anchorOrigin = state.origins.find(origin => origin.kind === state.anchorKind && origin.id === state.anchorId)
    if (!anchorOrigin) return
    const newAnchorX = cell.x - state.offsetX
    const newAnchorY = cell.y - state.offsetY
    const dx = newAnchorX - anchorOrigin.rect.x
    const dy = newAnchorY - anchorOrigin.rect.y
    if (dx === state.dx && dy === state.dy && state.moved) return
    state.dx = dx
    state.dy = dy
    state.copy = event.altKey
    state.moved = state.moved || dx !== 0 || dy !== 0
    if (state.copy) {
      const copyableOrigins = state.origins.filter(origin => origin.kind === 'shelf' || origin.kind === 'wall')
      state.invalid = !copyableOrigins.every(origin => rectFits(props.plan, { x: origin.rect.x + dx, y: origin.rect.y + dy, width: origin.rect.width, height: origin.rect.height }))
    }
    else {
      const result = moveSelection(props.plan, state.elements, dx, dy)
      state.invalid = !result.moved
    }
  }
}

function moveGhostRects(): { rect: Rectangle, invalid: boolean }[] {
  const state = drag.value
  if (!state || state.mode !== 'move') return []
  return state.origins.map(origin => ({
    rect: { x: origin.rect.x + state.dx, y: origin.rect.y + state.dy, width: origin.rect.width, height: origin.rect.height },
    invalid: state.invalid,
  }))
}

function onPointerUp() {
  const state = drag.value
  const rect = draftRect.value
  drag.value = null
  draftRect.value = null
  if (!state) return

  if (state.mode === 'draw') {
    if (!state.moved) {
      if (state.kind === 'shelf') {
        const size = props.defaultShelfSize ?? { width: 6, height: 2 }
        const rectangle = { x: state.startX, y: state.startY, width: size.width, height: size.height }
        if (shelfPlacementIsValid(props.plan, rectangle)) emit('create-shelf', rectangle)
        else showFlash({ ...rectangle, invalid: true })
      }
      else {
        const rectangle = { x: state.startX, y: state.startY, width: 1, height: 1 }
        if (wallPlacementIsValid(props.plan, rectangle)) emit('create-wall', rectangle)
        else showFlash({ ...rectangle, invalid: true })
      }
      return
    }
    if (!rect) return
    if (rect.invalid) {
      showFlash(rect)
      return
    }
    if (state.kind === 'wall') emit('create-wall', { x: rect.x, y: rect.y, width: rect.width, height: rect.height })
    else emit('create-shelf', { x: rect.x, y: rect.y, width: rect.width, height: rect.height })
    return
  }

  if (state.mode === 'resize') {
    if (!rect) return
    if (rect.invalid) {
      showFlash(rect)
      return
    }
    if (rect.x === state.rect.x && rect.y === state.rect.y && rect.width === state.rect.width && rect.height === state.rect.height) return
    emit('resize-element', { kind: state.kind, id: state.id, x: rect.x, y: rect.y, width: rect.width, height: rect.height })
    return
  }

  if (state.mode === 'marquee') {
    if (!rect) return
    const hits = elementsInRect(rect)
    if (hits.length === 0) return
    const merged = [...selection.value]
    for (const hit of hits) {
      if (!merged.some(element => element.kind === hit.kind && element.id === hit.id)) merged.push(hit)
    }
    emit('select', merged)
    return
  }

  if (state.mode === 'move') {
    if (!state.moved) return
    if (state.invalid) {
      emit('move-rejected')
      return
    }
    if (state.copy) emit('copy-selection', { elements: state.elements.filter(element => element.kind === 'shelf' || element.kind === 'wall'), dx: state.dx, dy: state.dy })
    else emit('move-selection', { elements: state.elements, dx: state.dx, dy: state.dy })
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
    const depth = side === 'top' || side === 'bottom' ? shelf.height : shelf.width
    const tick = Math.min(tickLength.value, (depth * cellSize.value) / 3)
    const sizes = splitSide(length, parts)
    let offset = 0
    for (let index = 0; index < sizes.length - 1; index++) {
      offset += sizes[index] ?? 0
      if (side === 'top') {
        const x = (shelf.x + offset) * cellSize.value
        boundaries.push({ x1: x, y1: shelf.y * cellSize.value, x2: x, y2: shelf.y * cellSize.value + tick })
      }
      else if (side === 'bottom') {
        const x = (shelf.x + offset) * cellSize.value
        const y = (shelf.y + shelf.height) * cellSize.value
        boundaries.push({ x1: x, y1: y - tick, x2: x, y2: y })
      }
      else if (side === 'left') {
        const y = (shelf.y + offset) * cellSize.value
        boundaries.push({ x1: shelf.x * cellSize.value, y1: y, x2: shelf.x * cellSize.value + tick, y2: y })
      }
      else {
        const y = (shelf.y + offset) * cellSize.value
        const x = (shelf.x + shelf.width) * cellSize.value
        boundaries.push({ x1: x - tick, y1: y, x2: x, y2: y })
      }
    }
  }
  return boundaries
}

const sectionsList = computed(() => sections(props.plan))

const viewBoxParts = computed(() => {
  if (!props.viewBox) return { x: 0, y: 0, width: svgWidth.value, height: svgHeight.value }
  const [x, y, width, height] = props.viewBox.split(' ').map(Number)
  return { x: x ?? 0, y: y ?? 0, width: width || svgWidth.value, height: height || svgHeight.value }
})

const zoomScale = computed(() => {
  if (!viewBoxParts.value.width) return 1
  return svgWidth.value / viewBoxParts.value.width
})

const measureText = ref<SVGTextElement | null>(null)
const baseCharWidth = ref(6)

function measureCharWidth() {
  const element = measureText.value
  if (!element || typeof element.getComputedTextLength !== 'function') return
  const sample = 'Spaghetti, Haferflocken, Mineralwasser, Käse'
  element.textContent = sample
  const length = element.getComputedTextLength()
  if (length > 0) baseCharWidth.value = length / sample.length
}

onMounted(() => {
  measureCharWidth()
  document.fonts?.ready.then(measureCharWidth)
})

const labelFontSize = computed(() => 10 / zoomScale.value)
const labelCharWidth = computed(() => baseCharWidth.value / zoomScale.value)

function sectionPlaces(section: Section): ProductPlaceView[] {
  return (props.places ?? []).filter(item => item.shelfId === section.shelfId && item.side === section.side && item.part === section.part)
}

function sectionBandRect(section: Section): Rectangle | null {
  const shelf = props.plan.shelves.find(candidate => candidate.id === section.shelfId)
  const firstCell = section.accessCells[0]
  const lastCell = section.accessCells[section.accessCells.length - 1]
  if (!shelf || !firstCell || !lastCell) return null
  const thickness = cellSize.value / 3
  if (section.side === 'top') {
    return { x: firstCell.x * cellSize.value, y: shelf.y * cellSize.value, width: (lastCell.x - firstCell.x + 1) * cellSize.value, height: thickness }
  }
  if (section.side === 'bottom') {
    return { x: firstCell.x * cellSize.value, y: (shelf.y + shelf.height) * cellSize.value - thickness, width: (lastCell.x - firstCell.x + 1) * cellSize.value, height: thickness }
  }
  if (section.side === 'left') {
    return { x: shelf.x * cellSize.value, y: firstCell.y * cellSize.value, width: thickness, height: (lastCell.y - firstCell.y + 1) * cellSize.value }
  }
  return { x: (shelf.x + shelf.width) * cellSize.value - thickness, y: firstCell.y * cellSize.value, width: thickness, height: (lastCell.y - firstCell.y + 1) * cellSize.value }
}

function isSelectedSection(section: Section): boolean {
  const chosen = props.selectedSection
  if (!chosen) return false
  return section.shelfId === chosen.shelfId && section.side === chosen.side && section.part === chosen.part
}

function sectionBandClass(section: Section): string {
  if (section.reachable === false) return 'pointer-events-none fill-line/20 stroke-line'
  if (dragOverKey.value === sectionKey(section)) return 'cursor-pointer fill-tool-subtle stroke-tool [stroke-dasharray:4_3]'
  if (isSelectedSection(section)) return 'cursor-pointer fill-tool-subtle stroke-tool'
  return 'cursor-pointer fill-surface-overlay/70 stroke-line-strong'
}

function onSectionPointerDown(event: PointerEvent, section: Section) {
  if ((props.readonly && !props.pickSection) || section.reachable === false) return
  if (!props.pickSection) event.stopPropagation()
  emit('tap-section', { shelfId: section.shelfId, side: section.side, part: section.part })
}

const MIN_TOUCH_TARGET = 44

function outwardStep(side: Side): Point {
  if (side === 'top') return { x: 0, y: -1 }
  if (side === 'bottom') return { x: 0, y: 1 }
  if (side === 'left') return { x: -1, y: 0 }
  return { x: 1, y: 0 }
}

function aisleDepthCells(section: Section, grid: boolean[][]): number {
  if (section.accessCells.length === 0) return 0
  const step = outwardStep(section.side)
  let shortest = Number.POSITIVE_INFINITY
  for (const accessCell of section.accessCells) {
    let depth = 0
    let cursor: Point = accessCell
    while (grid[cursor.y]?.[cursor.x]) {
      depth += 1
      cursor = { x: cursor.x + step.x, y: cursor.y + step.y }
    }
    shortest = Math.min(shortest, depth)
  }
  return shortest
}

function hitRectFor(section: Section, grid: boolean[][]): Rectangle | null {
  const band = sectionBandRect(section)
  if (!band) return null
  const depthPx = Math.min(MIN_TOUCH_TARGET, (aisleDepthCells(section, grid) * cellSize.value) / 2)
  if (section.side === 'top') return { x: band.x, y: band.y - depthPx, width: band.width, height: depthPx + band.height }
  if (section.side === 'bottom') return { x: band.x, y: band.y, width: band.width, height: depthPx + band.height }
  if (section.side === 'left') return { x: band.x - depthPx, y: band.y, width: depthPx + band.width, height: band.height }
  return { x: band.x, y: band.y, width: depthPx + band.width, height: band.height }
}

const hitTargets = computed(() => {
  if (!props.pickSection) return []
  const grid = aisleGrid(props.plan)
  return sectionsList.value
    .filter(section => section.reachable !== false)
    .map(section => ({ section, rect: hitRectFor(section, grid) }))
    .filter((target): target is { section: Section, rect: Rectangle } => target.rect !== null)
})

const chosenTint = computed<Rectangle | null>(() => {
  if (!props.pickSection) return null
  const section = sectionsList.value.find(candidate => isSelectedSection(candidate))
  const shelf = section ? props.plan.shelves.find(candidate => candidate.id === section.shelfId) : undefined
  const band = section ? sectionBandRect(section) : null
  if (!section || !shelf || !band) return null
  const halfWidth = (shelf.width * cellSize.value) / 2
  const halfHeight = (shelf.height * cellSize.value) / 2
  if (section.side === 'top') return { x: band.x, y: band.y, width: band.width, height: halfHeight }
  if (section.side === 'bottom') return { x: band.x, y: band.y + band.height - halfHeight, width: band.width, height: halfHeight }
  if (section.side === 'left') return { x: band.x, y: band.y, width: halfWidth, height: band.height }
  return { x: band.x + band.width - halfWidth, y: band.y, width: halfWidth, height: band.height }
})

function fullLabel(section: Section): string {
  return sectionPlaces(section).map(item => item.productName).join(', ')
}

const LABEL_LINE_RATIO = 1.3

const oppositeSide: Record<Side, Side> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' }

function sectionDepth(section: Section): number {
  const shelf = props.plan.shelves.find(candidate => candidate.id === section.shelfId)
  if (!shelf) return 0
  return (section.side === 'top' || section.side === 'bottom' ? shelf.height : shelf.width) * cellSize.value
}

function sectionFontSize(section: Section): number {
  const sharesDepth = sectionsList.value.some(other => other.shelfId === section.shelfId && other.side === oppositeSide[section.side] && sectionPlaces(other).length > 0)
  const room = sharesDepth ? sectionDepth(section) / 2 : sectionDepth(section)
  return Math.min(labelFontSize.value, room / LABEL_LINE_RATIO)
}

function truncatedLabel(section: Section): string {
  const text = sectionLabelText(sectionPlaces(section).map(item => item.productName))
  const rect = sectionBandRect(section)
  if (!rect) return text
  const available = section.side === 'left' || section.side === 'right' ? rect.height : rect.width
  const charWidth = labelCharWidth.value * sectionFontSize(section) / labelFontSize.value
  return fitLabel(text, available - charWidth, charWidth)
}

function labelPosition(section: Section): { x: number, y: number, rotate: number } {
  const rect = sectionBandRect(section)
  if (!rect) return { x: 0, y: 0, rotate: 0 }
  const inset = Math.min(sectionDepth(section) / 2, Math.max(cellSize.value / 6, (sectionFontSize(section) * LABEL_LINE_RATIO) / 2))
  if (section.side === 'top') return { x: rect.x + rect.width / 2, y: rect.y + inset, rotate: 0 }
  if (section.side === 'bottom') return { x: rect.x + rect.width / 2, y: rect.y + rect.height - inset, rotate: 0 }
  if (section.side === 'left') return { x: rect.x + inset, y: rect.y + rect.height / 2, rotate: -90 }
  return { x: rect.x + rect.width - inset, y: rect.y + rect.height / 2, rotate: -90 }
}

function shelfHasProductLabel(shelf: ShelfRect): boolean {
  return sectionsList.value.some(section => section.shelfId === shelf.id && sectionPlaces(section).length > 0)
}

function shelfIsTall(shelf: ShelfRect): boolean {
  return shelf.height > shelf.width
}

function shelfFontSize(shelf: ShelfRect): number {
  const depth = (shelfIsTall(shelf) ? shelf.width : shelf.height) * cellSize.value
  return Math.min(labelFontSize.value, depth / LABEL_LINE_RATIO)
}

function shelfLabelText(shelf: ShelfRect): string {
  const available = (shelfIsTall(shelf) ? shelf.height : shelf.width) * cellSize.value
  const charWidth = labelCharWidth.value * shelfFontSize(shelf) / labelFontSize.value
  return fitLabel(shelf.name, available - charWidth, charWidth)
}

const routePoints = computed(() => (props.routePath ?? []).map(point => `${point.x * cellSize.value + cellSize.value / 2},${point.y * cellSize.value + cellSize.value / 2}`).join(' '))
const walkedPoints = computed(() => (props.walkedPath ?? []).map(point => `${point.x * cellSize.value + cellSize.value / 2},${point.y * cellSize.value + cellSize.value / 2}`).join(' '))

function markerPosition(marker: StopMarker): Point {
  return { x: marker.x * cellSize.value + cellSize.value / 2, y: marker.y * cellSize.value + cellSize.value / 2 }
}

const MARKER_GAP = 2

const markerDiameter = computed(() => 2 * Math.max(10, cellSize.value / 2) + MARKER_GAP)

function markerAxis(marker: StopMarker, walkable: boolean[][]): 'x' | 'y' {
  const horizontal = Number(walkable[marker.y]?.[marker.x - 1] ?? false) + Number(walkable[marker.y]?.[marker.x + 1] ?? false)
  const vertical = Number(walkable[marker.y - 1]?.[marker.x] ?? false) + Number(walkable[marker.y + 1]?.[marker.x] ?? false)
  return vertical > horizontal ? 'y' : 'x'
}

const spreadStopMarkers = computed(() => {
  const markers = props.stopMarkers ?? []
  const walkable = aisleGrid(props.plan)
  const positions = markers.map(marker => ({ ...markerPosition(marker), axis: markerAxis(marker, walkable) }))
  const spread = spreadMarkers(positions, markerDiameter.value)
  return markers.map((marker, index) => ({ marker, position: spread[index] ?? { ...markerPosition(marker), anchorX: markerPosition(marker).x, anchorY: markerPosition(marker).y } }))
})

function markerRadius(marker: StopMarker): number {
  if (marker.state === 'next') return Math.max(10, cellSize.value / 2)
  return Math.max(8, cellSize.value / 2.5)
}

function markerClass(marker: StopMarker): string {
  if (marker.state === 'done') return 'fill-line-strong stroke-on-accent'
  if (marker.state === 'skipped') return 'fill-surface-overlay stroke-line-strong'
  return 'fill-tool stroke-on-accent'
}

function markerTextClass(marker: StopMarker): string {
  if (marker.state === 'skipped') return 'fill-muted-foreground text-[10px] font-mono font-semibold tabular-nums'
  return 'fill-on-accent text-[10px] font-mono font-semibold tabular-nums'
}

function markerDash(marker: StopMarker): string | undefined {
  return marker.state === 'skipped' ? '3 2' : undefined
}

function isSelectedWall(wall: WallRect): boolean {
  return selectionHas('wall', wall.id)
}

function isSelectedShelf(shelf: ShelfRect): boolean {
  return selectionHas('shelf', shelf.id)
}

const SELECTION_BAR_HEIGHT = 44
const SELECTION_BAR_GAP = 8

const selectionBoundingRect = computed<Rectangle | null>(() => {
  if (selection.value.length === 0) return null
  const rects = selection.value
    .map(element => rectangleOf(element.kind, element.id))
    .filter((rect): rect is Rectangle => rect !== null)
  if (rects.length === 0) return null
  const minX = Math.min(...rects.map(rect => rect.x))
  const minY = Math.min(...rects.map(rect => rect.y))
  const maxX = Math.max(...rects.map(rect => rect.x + rect.width))
  const maxY = Math.max(...rects.map(rect => rect.y + rect.height))
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
})

function toScreenX(svgX: number): number {
  return (svgX - viewBoxParts.value.x) * zoomScale.value
}

function toScreenY(svgY: number): number {
  return (svgY - viewBoxParts.value.y) * zoomScale.value
}

const selectionBarPosition = computed(() => {
  const rect = selectionBoundingRect.value
  if (!rect) return null
  const left = toScreenX(rect.x * cellSize.value)
  const topOfSelection = toScreenY(rect.y * cellSize.value)
  const bottomOfSelection = toScreenY((rect.y + rect.height) * cellSize.value)
  const fitsAbove = topOfSelection - SELECTION_BAR_HEIGHT - SELECTION_BAR_GAP >= 0
  const top = fitsAbove ? topOfSelection - SELECTION_BAR_HEIGHT - SELECTION_BAR_GAP : bottomOfSelection + SELECTION_BAR_GAP
  return { top, left }
})

const canRotateSelection = computed(() => selection.value.length === 1 && (selection.value[0]!.kind === 'shelf' || selection.value[0]!.kind === 'wall'))

const contextMenuTarget = ref<ElementReference | null>(null)
let elementContextMenuEvent: Event | null = null

function onElementContextMenu(event: MouseEvent, kind: ElementKind, id: number) {
  if (props.readonly || !isDirectTool(props.tool)) return
  elementContextMenuEvent = event
  if (!selectionHas(kind, id)) emit('select', [{ kind, id }])
  contextMenuTarget.value = { kind, id }
}

function onSvgContextMenu(event: MouseEvent) {
  if (event !== elementContextMenuEvent) contextMenuTarget.value = null
  elementContextMenuEvent = null
}
</script>

<template>
  <div ref="container" class="relative w-full min-w-0 select-none" :class="props.readonly ? '' : 'h-full touch-none overflow-auto'">
    <div class="relative w-fit">
      <ContextMenu>
        <ContextMenuTrigger as-child :disabled="props.readonly">
          <svg
            :width="svgWidth"
            :height="svgHeight"
            :viewBox="props.viewBox ?? `0 0 ${svgWidth} ${svgHeight}`"
            role="img"
            :aria-label="props.storeName ? `Lageplan ${props.storeName}` : 'Lageplan'"
            class="rounded-md border border-line bg-surface"
            @pointerdown="onBackgroundPointerDown"
            @pointermove="onPointerMove"
            @pointerup="onPointerUp"
            @pointercancel="onPointerUp"
            @contextmenu="onSvgContextMenu"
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
            v-if="!props.readonly"
            x="0"
            y="0"
            :width="svgWidth"
            :height="svgHeight"
            class="pointer-events-none fill-none stroke-line-strong"
            stroke-width="1"
          />
          <rect
            v-for="wall in props.plan.walls"
            :key="`wall-${wall.id}`"
            :x="wall.x * cellSize"
            :y="wall.y * cellSize"
            :width="wall.width * cellSize"
            :height="wall.height * cellSize"
            class="fill-line-strong"
            :class="{ 'stroke-tool': isSelectedWall(wall) }"
            stroke-width="1.5"
            rx="3"
            @pointerdown="(event) => onWallPointerDown(event, wall)"
            @contextmenu="(event) => onElementContextMenu(event, 'wall', wall.id)"
          />
          <rect
            v-for="shelf in props.plan.shelves"
            :key="shelf.id"
            :x="shelf.x * cellSize"
            :y="shelf.y * cellSize"
            :width="shelf.width * cellSize"
            :height="shelf.height * cellSize"
            class="fill-surface-overlay stroke-line-strong"
            :class="{ 'stroke-tool': isSelectedShelf(shelf) }"
            stroke-width="1.5"
            rx="3"
            @pointerdown="(event) => onShelfPointerDown(event, shelf)"
            @contextmenu="(event) => onElementContextMenu(event, 'shelf', shelf.id)"
          />
          <text
            v-for="shelf in props.plan.shelves"
            v-show="!shelfHasProductLabel(shelf)"
            :key="`label-${shelf.id}`"
            :x="shelf.x * cellSize + (shelf.width * cellSize) / 2"
            :y="shelf.y * cellSize + (shelf.height * cellSize) / 2"
            :transform="shelfIsTall(shelf) ? `rotate(-90 ${shelf.x * cellSize + (shelf.width * cellSize) / 2} ${shelf.y * cellSize + (shelf.height * cellSize) / 2})` : undefined"
            text-anchor="middle"
            dominant-baseline="middle"
            :style="{ fontSize: `${shelfFontSize(shelf)}px` }"
            class="pointer-events-none fill-ink"
          >
            <title>{{ shelf.name }}</title>
            {{ shelfLabelText(shelf) }}
          </text>

          <text ref="measureText" x="-1000" y="-1000" class="pointer-events-none fill-ink text-[10px]" aria-hidden="true" />

          <template v-for="shelf in props.plan.shelves" :key="`sides-${shelf.id}`">
            <line
              v-for="(boundary, index) in sectionBoundaries(shelf)"
              :key="`${shelf.id}-boundary-${index}`"
              :x1="boundary.x1"
              :y1="boundary.y1"
              :x2="boundary.x2"
              :y2="boundary.y2"
              class="pointer-events-none stroke-line-strong"
              stroke-width="1.5"
            />
          </template>

          <template v-if="props.pickSection || (props.tool === 'products' && !props.readonly)">
            <rect
              v-for="section in sectionsList"
              :key="`band-${section.shelfId}-${section.side}-${section.part}`"
              :x="sectionBandRect(section)?.x"
              :y="sectionBandRect(section)?.y"
              :width="sectionBandRect(section)?.width"
              :height="sectionBandRect(section)?.height"
              :class="sectionBandClass(section)"
              stroke-width="1.5"
              @pointerdown="(event) => onSectionPointerDown(event, section)"
              @dragover="(event) => onSectionDragOver(event, section)"
              @dragleave="onSectionDragLeave"
              @drop="(event) => onSectionDrop(event, section)"
            />
          </template>

          <rect
            v-if="chosenTint"
            :x="chosenTint.x"
            :y="chosenTint.y"
            :width="chosenTint.width"
            :height="chosenTint.height"
            class="pointer-events-none fill-tool/30"
          />

          <rect
            v-for="target in hitTargets"
            :key="`hit-${target.section.shelfId}-${target.section.side}-${target.section.part}`"
            :x="target.rect.x"
            :y="target.rect.y"
            :width="target.rect.width"
            :height="target.rect.height"
            class="cursor-pointer fill-transparent"
            @pointerdown="(event) => onSectionPointerDown(event, target.section)"
            @dragover="(event) => onSectionDragOver(event, target.section)"
            @dragleave="onSectionDragLeave"
            @drop="(event) => onSectionDrop(event, target.section)"
          />

          <template v-for="section in sectionsList" :key="`label-${section.shelfId}-${section.side}-${section.part}`">
            <text
              v-if="sectionPlaces(section).length > 0"
              :x="labelPosition(section).x"
              :y="labelPosition(section).y"
              :transform="labelPosition(section).rotate ? `rotate(${labelPosition(section).rotate} ${labelPosition(section).x} ${labelPosition(section).y})` : undefined"
              text-anchor="middle"
              dominant-baseline="middle"
              :style="{ fontSize: `${sectionFontSize(section)}px` }"
              class="pointer-events-none fill-ink"
            >
              <title>{{ fullLabel(section) }}</title>
              {{ truncatedLabel(section) }}
            </text>
          </template>

          <polyline
            v-if="walkedPoints"
            :points="walkedPoints"
            class="pointer-events-none fill-none stroke-line-strong"
            stroke-width="3"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <polyline
            v-if="routePoints"
            :points="routePoints"
            class="pointer-events-none fill-none stroke-tool"
            stroke-width="3"
            stroke-linecap="round"
            stroke-linejoin="round"
          />

          <g v-for="{ marker, position } in spreadStopMarkers" :key="`marker-${marker.number}`" class="pointer-events-none">
            <line
              v-if="position.x !== position.anchorX || position.y !== position.anchorY"
              :x1="position.anchorX"
              :y1="position.anchorY"
              :x2="position.x"
              :y2="position.y"
              class="stroke-line-strong"
              stroke-width="1.5"
            />
            <circle
              :cx="position.x"
              :cy="position.y"
              :r="markerRadius(marker)"
              :class="markerClass(marker)"
              :stroke-dasharray="markerDash(marker)"
              stroke-width="1.5"
            />
            <text
              :x="position.x"
              :y="position.y"
              text-anchor="middle"
              dominant-baseline="middle"
              :class="markerTextClass(marker)"
            >
              {{ marker.number }}
            </text>
          </g>

          <g v-if="props.plan.entrance">
            <title>Eingang</title>
            <rect
              :x="props.plan.entrance.x * cellSize"
              :y="props.plan.entrance.y * cellSize"
              :width="cellSize"
              :height="cellSize"
              class="fill-tool-subtle"
              :class="selectionHas('entrance', 0) ? 'stroke-tool' : 'stroke-tool/60'"
              stroke-width="1.5"
              @pointerdown="(event) => onElementPointerDown(event, 'entrance', 0)"
              @contextmenu="(event) => onElementContextMenu(event, 'entrance', 0)"
            />
            <foreignObject :x="props.plan.entrance.x * cellSize" :y="props.plan.entrance.y * cellSize" :width="cellSize" :height="cellSize" class="pointer-events-none">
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
              class="fill-tool-subtle"
              :class="selectionHas('checkout', 0) ? 'stroke-tool' : 'stroke-tool/60'"
              stroke-width="1.5"
              @pointerdown="(event) => onElementPointerDown(event, 'checkout', 0)"
              @contextmenu="(event) => onElementContextMenu(event, 'checkout', 0)"
            />
            <foreignObject :x="props.plan.checkout.x * cellSize" :y="props.plan.checkout.y * cellSize" :width="cellSize" :height="cellSize" class="pointer-events-none">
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

          <rect
            v-for="(ghost, index) in moveGhostRects()"
            :key="`ghost-${index}`"
            :x="ghost.rect.x * cellSize"
            :y="ghost.rect.y * cellSize"
            :width="ghost.rect.width * cellSize"
            :height="ghost.rect.height * cellSize"
            class="pointer-events-none"
            :class="ghost.invalid ? 'fill-danger-subtle stroke-danger' : 'fill-tool-subtle stroke-tool'"
            stroke-width="2"
            stroke-dasharray="4"
          />

          <template v-if="resizeTarget && !isDragging">
            <rect
              v-for="handle in resizeHandles"
              :key="`handle-${handle}`"
              :x="handlePosition(resizeTarget.rect, handle).x - 4"
              :y="handlePosition(resizeTarget.rect, handle).y - 4"
              width="8"
              height="8"
              class="fill-tool stroke-on-accent"
              stroke-width="1"
              @pointerdown="(event) => onHandlePointerDown(event, handle)"
            />
          </template>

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
        </svg>
        </ContextMenuTrigger>
        <ContextMenuContent v-if="!props.readonly && contextMenuTarget">
          <ContextMenuItem @select="emit('duplicate-selection')">
            Duplizieren
            <ContextMenuShortcut>Strg+D</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem v-if="canRotateSelection" @select="emit('rotate-selection')">
            Drehen
            <ContextMenuShortcut>Q</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem class="text-danger" @select="emit('delete-selection')">
            Löschen
            <ContextMenuShortcut>Entf</ContextMenuShortcut>
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
      <PlanSelectionBar
        v-if="!props.readonly && selectionBarPosition && selection.length > 0"
        :count="selection.length"
        :can-rotate="canRotateSelection"
        :top="selectionBarPosition.top"
        :left="selectionBarPosition.left"
        :hidden="isDragging"
        @duplicate="emit('duplicate-selection')"
        @rotate="emit('rotate-selection')"
        @delete="emit('delete-selection')"
      />
      <slot name="overlay" />
    </div>
    <div ref="legend" class="mt-2 flex flex-wrap gap-4 text-small text-muted-foreground">
      <span class="flex items-center gap-1.5">
        <DoorOpen class="size-4 text-tool" />
        Eingang
      </span>
      <span class="flex items-center gap-1.5">
        <ShoppingCart class="size-4 text-tool" />
        Kasse
      </span>
      <span class="flex items-center gap-1.5">
        <span class="size-3 rounded-sm bg-line-strong" />
        Wand
      </span>
    </div>
  </div>
</template>
