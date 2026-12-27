<script setup lang="ts">
import { onKeyStroke, useEventListener, useMediaQuery } from '@vueuse/core'
import { Focus, Maximize2, Minimize2, Minus, Plus } from '@lucide/vue'
import { toast } from 'vue-sonner'
import {
  findSection,
  moveSelection,
  nextShelfName,
  reachability,
  rectFits,
  rotateSide,
  rotateShelf,
  rotatedSectionLocation,
  shrinkImpact,
  shrinkImpactIsEmpty,
  snapshotFloorPlan,
  withoutStaleSections,
} from '#shared/utils/floorPlan'
import type { ElementKind, ElementReference, FloorPlan, Point, ShelfRectangle as ShelfRect, ShrinkImpact, Side, WallRectangle as WallRect } from '#shared/utils/floorPlan'
import { prunedToast, unreachablePlacements } from '#shared/utils/placements'
import NumberText from '~/components/NumberText.vue'
import FloorPlanGrid from '~/components/floor-plan/FloorPlanGrid.vue'
import GridShrinkDialog from '~/components/floor-plan/GridShrinkDialog.vue'
import PlanInfoPanel from '~/components/floor-plan/PlanInfoPanel.vue'
import PlanStatusLine from '~/components/floor-plan/PlanStatusLine.vue'
import PlanToolRail from '~/components/floor-plan/PlanToolRail.vue'
import ProductPlacePanel from '~/components/floor-plan/ProductPlacePanel.vue'
import ShelfPanel from '~/components/floor-plan/ShelfPanel.vue'
import WallPanel from '~/components/floor-plan/WallPanel.vue'
import ZoomablePlan from '~/components/floor-plan/ZoomablePlan.vue'
import { Button } from '~/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '~/components/ui/tooltip'
import { useIsOnline } from '~/composables/useIsOnline'

interface Place { id: number, productId: number, productName: string, shelfId: number, side: Side, part: number }
interface PlanState extends FloorPlan { id: number, name: string, places: Place[] }
interface ProductOption { id: number, name: string, unavailableStoreIds: number[], placedStoreCount: number }

interface SnapshotShelf { id: number, name: string, x: number, y: number, width: number, height: number }
interface SnapshotSide { id: number, shelfId: number, side: Side, parts: number }
interface SnapshotWall { id: number, x: number, y: number, width: number, height: number }
interface SnapshotPlaceRow { id: number, productId: number, shelfId: number, side: Side, part: number }
interface PlanSnapshot {
  columns: number
  rows: number
  entrance: Point | null
  checkout: Point | null
  shelves: SnapshotShelf[]
  shelfSides: SnapshotSide[]
  walls: SnapshotWall[]
  places: SnapshotPlaceRow[]
}

type Tool = 'select' | 'draw' | 'wall' | 'entrance' | 'checkout' | 'products' | 'hand'

const route = useRoute()
const storeId = Number(route.params.id)

const { data } = await useFetch<PlanState>(`/api/stores/${storeId}`)
if (!data.value) {
  throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
}

useHead({ title: () => `Lageplan ${data.value!.name}` })

const { data: productsData, refresh: refreshProducts } = await useFetch<ProductOption[]>('/api/products')

const plan = ref<PlanState>(data.value)
const tool = ref<Tool>('select')
const selected = ref<ElementReference[]>([])
const selectedSection = ref<{ shelfId: number, side: Side, part: number } | null>(null)
const pendingGridSize = ref<{ columns: number, rows: number } | null>(null)
const shrinkDialogOpen = ref(false)
const shrinkImpactValue = ref<ShrinkImpact | null>(null)
const defaultShelfSize = ref({ width: 6, height: 2 })

watch(tool, () => {
  selected.value = []
  selectedSection.value = null
})

async function reloadPlan() {
  const refreshed = await $fetch<PlanState>(`/api/stores/${storeId}`)
  plan.value = refreshed
  selected.value = []
}

const history = usePlanHistory(storeId, reloadPlan)

const selectedShelf = computed(() => selected.value.length === 1 && selected.value[0]!.kind === 'shelf' ? plan.value.shelves.find(shelf => shelf.id === selected.value[0]!.id) ?? null : null)
const selectedWall = computed(() => selected.value.length === 1 && selected.value[0]!.kind === 'wall' ? plan.value.walls.find(wall => wall.id === selected.value[0]!.id) ?? null : null)
const problems = computed(() => reachability(plan.value))
const unreachablePlaceEntries = computed(() => unreachablePlacements(plan.value, plan.value.places).map(item => ({ productId: item.productId, productName: item.productName })))

const placedCount = computed(() => {
  const placedIds = new Set(plan.value.places.map(item => item.productId))
  const unavailableIds = new Set((productsData.value ?? []).filter(item => item.unavailableStoreIds.includes(storeId)).map(item => item.id))
  return (productsData.value ?? []).filter(item => placedIds.has(item.id) || unavailableIds.has(item.id)).length
})
const totalProductCount = computed(() => (productsData.value ?? []).length)

const currentSection = computed(() => {
  if (!selectedSection.value) return null
  const section = findSection(plan.value, selectedSection.value)
  return section ? { shelfId: section.shelfId, side: section.side, part: section.part, label: section.label } : null
})

const productsHere = computed(() => {
  if (!selectedSection.value) return []
  return plan.value.places
    .filter(item => item.shelfId === selectedSection.value!.shelfId && item.side === selectedSection.value!.side && item.part === selectedSection.value!.part)
    .map(item => ({ productId: item.productId, productName: item.productName }))
})

function locateProductStatus(productId: number): { label: string | null, unavailable: boolean } {
  const product = productsData.value?.find(item => item.id === productId)
  if (product?.unavailableStoreIds.includes(storeId)) return { label: null, unavailable: true }
  const place = plan.value.places.find(item => item.productId === productId)
  if (!place) return { label: null, unavailable: false }
  const section = findSection(plan.value, place)
  return { label: section?.label ?? null, unavailable: false }
}

const unplacedProducts = computed(() => (productsData.value ?? [])
  .filter(item => !item.unavailableStoreIds.includes(storeId) && !plan.value.places.some(place => place.productId === item.id))
  .map(item => ({ id: item.id, name: item.name })))

const unavailableHereProducts = computed(() => (productsData.value ?? [])
  .filter(item => item.unavailableStoreIds.includes(storeId))
  .map(item => ({ id: item.id, name: item.name })))

const isDesktop = useMediaQuery('(min-width: 768px)')
const isOnline = useIsOnline()

const gridPixelSize = ref<{ width: number, height: number } | null>(null)
const planSize = computed(() => gridPixelSize.value ?? { width: plan.value.columns * 24, height: plan.value.rows * 24 })
const viewport = usePlanViewport(planSize)
const fullscreen = useEditorFullscreen()

watch(isDesktop, (desktop) => {
  if (!desktop) fullscreen.close()
})

const fullscreenLabel = computed(() => fullscreen.expanded.value ? 'Vollbild beenden' : 'Vollbild')
const canvasWrapper = ref<HTMLElement | null>(null)

function onCanvasWheel(event: WheelEvent) {
  if (!event.ctrlKey && !event.metaKey) return
  event.preventDefault()
  const svg = canvasWrapper.value?.querySelector('svg')
  const rect = svg?.getBoundingClientRect()
  if (!rect || rect.width === 0) return
  const box = viewport.viewBox.value.split(' ').map(Number)
  const [boxX, boxY, boxWidth, boxHeight] = box
  const fractionX = (event.clientX - rect.left) / rect.width
  const fractionY = (event.clientY - rect.top) / rect.height
  const point = { x: (boxX ?? 0) + fractionX * (boxWidth ?? planSize.value.width), y: (boxY ?? 0) + fractionY * (boxHeight ?? planSize.value.height) }
  const factor = Math.exp(-event.deltaY / 200)
  viewport.zoomAtPoint(factor, point)
}

const spaceHeld = ref(false)
const panning = ref(false)
let lastPanClient: { pointerId: number, x: number, y: number } | null = null
const canvasCursor = computed(() => {
  if (panning.value) return 'cursor-grabbing'
  return spaceHeld.value || tool.value === 'hand' ? 'cursor-grab' : ''
})

function startsPan(event: PointerEvent): boolean {
  if (event.button === 1) return true
  if (event.button !== 0) return false
  if (event.target instanceof Element && event.target.closest('button')) return false
  return spaceHeld.value || tool.value === 'hand'
}

function onCanvasMouseDown(event: MouseEvent) {
  if (event.button === 1) event.preventDefault()
}

function onPanPointerDown(event: PointerEvent) {
  if (panning.value) {
    event.stopPropagation()
    return
  }
  if (!startsPan(event)) return
  event.stopPropagation()
  panning.value = true
  lastPanClient = { pointerId: event.pointerId, x: event.clientX, y: event.clientY }
  ;(event.currentTarget as Element).setPointerCapture?.(event.pointerId)
}

function onPanPointerMove(event: PointerEvent) {
  if (!panning.value || lastPanClient?.pointerId !== event.pointerId) return
  const svg = canvasWrapper.value?.querySelector('svg')
  const rect = svg?.getBoundingClientRect()
  if (!rect || rect.width === 0) return
  const box = viewport.viewBox.value.split(' ').map(Number)
  const boxWidth = box[2] ?? planSize.value.width
  const boxHeight = box[3] ?? planSize.value.height
  const dxClient = event.clientX - lastPanClient.x
  const dyClient = event.clientY - lastPanClient.y
  lastPanClient = { pointerId: event.pointerId, x: event.clientX, y: event.clientY }
  viewport.pan(-dxClient * (boxWidth / rect.width), -dyClient * (boxHeight / rect.height))
}

function onPanPointerUp(event: PointerEvent) {
  if (lastPanClient?.pointerId !== event.pointerId) return
  panning.value = false
  lastPanClient = null
}

const toolHints: Record<Tool, string> = {
  select: 'Klick wählt aus, Ziehen verschiebt. Ziehen auf freier Fläche wählt mehrere aus. Neues zeichnen: Regal oder Wand.',
  draw: 'Klick auf freie Fläche setzt ein Regal in der letzten Größe, Ziehen zeichnet ein neues. Regale und Wände lassen sich anfassen und verschieben.',
  wall: 'Klick setzt ein einzelnes Feld, Ziehen zeichnet eine Wand als Linie (1 Kästchen dick).',
  entrance: 'Klick setzt den Eingang. Bestehenden Eingang einfach ziehen.',
  checkout: 'Klick setzt die Kasse. Bestehende Kasse einfach ziehen.',
  products: 'Abschnitt anklicken: Produkte hinzufügen · aus „Noch ohne Platz“ in den Plan ziehen.',
  hand: 'Ziehen verschiebt den Plan. Immer auch mit mittlerer Maustaste oder Leertaste+Ziehen.',
}
const selectionHint = computed(() => `${selected.value.length} ausgewählt · Ziehen verschiebt, Alt+Ziehen kopiert, Pfeiltasten schieben, Entf löscht, Esc hebt auf`)
const toolHint = computed(() => {
  if (!isOnline.value) return 'Nur online: Bearbeiten braucht eine Verbindung.'
  if (selected.value.length > 0) return selectionHint.value
  return toolHints[tool.value]
})

function errorMessage(error: unknown, fallback: string): string {
  const statusMessage = (error as { data?: { statusMessage?: string } })?.data?.statusMessage
  return statusMessage ?? fallback
}

function applyPrune(removedPlaces: number) {
  const message = prunedToast(removedPlaces)
  if (!message) return
  const stalePlaceIds = new Set(
    plan.value.places
      .filter(item => findSection(plan.value, item) === null)
      .map(item => item.id),
  )
  plan.value.places = plan.value.places.filter(item => !stalePlaceIds.has(item.id))
  toast(markRaw(NumberText), { componentProps: { text: message } })
}

async function createShelfStep(rectangle: { x: number, y: number, width: number, height: number }) {
  defaultShelfSize.value = { width: rectangle.width, height: rectangle.height }
  try {
    const { removedPlaces, ...created } = await $fetch<ShelfRect & { removedPlaces: number }>('/api/shelves', { method: 'POST', body: { storeId, ...rectangle } })
    plan.value.shelves.push(created)
    selected.value = [{ kind: 'shelf', id: created.id }]
    applyPrune(removedPlaces)
  }
  catch (error) {
    toast.error(errorMessage(error, 'Regal konnte nicht angelegt werden.'))
  }
}

function createShelf(rectangle: { x: number, y: number, width: number, height: number }) {
  return history.record(() => createShelfStep(rectangle))
}

async function createWallStep(rectangle: { x: number, y: number, width: number, height: number }) {
  try {
    const { removedPlaces, ...created } = await $fetch<WallRect & { removedPlaces: number }>('/api/walls', { method: 'POST', body: { storeId, ...rectangle } })
    plan.value.walls.push(created)
    selected.value = [{ kind: 'wall', id: created.id }]
    applyPrune(removedPlaces)
  }
  catch (error) {
    toast.error(errorMessage(error, 'Wand konnte nicht angelegt werden.'))
  }
}

function createWall(rectangle: { x: number, y: number, width: number, height: number }) {
  return history.record(() => createWallStep(rectangle))
}

async function resizeElementStep(payload: { kind: 'shelf' | 'wall', id: number, x: number, y: number, width: number, height: number }) {
  const element = payload.kind === 'shelf'
    ? plan.value.shelves.find(candidate => candidate.id === payload.id)
    : plan.value.walls.find(candidate => candidate.id === payload.id)
  if (!element) return
  const previous = { x: element.x, y: element.y, width: element.width, height: element.height }
  const rectangle = { x: payload.x, y: payload.y, width: payload.width, height: payload.height }
  Object.assign(element, rectangle)
  try {
    const result = await $fetch<{ removedPlaces: number }>(`/api/${payload.kind === 'shelf' ? 'shelves' : 'walls'}/${payload.id}`, { method: 'PATCH', body: rectangle })
    applyPrune(result.removedPlaces)
  }
  catch (error) {
    Object.assign(element, previous)
    toast.error(errorMessage(error, 'Verändern hat nicht geklappt.'))
  }
}

function resizeElement(payload: { kind: 'shelf' | 'wall', id: number, x: number, y: number, width: number, height: number }) {
  return history.record(() => resizeElementStep(payload))
}

async function renameShelfStep(name: string) {
  const shelf = selectedShelf.value
  if (!shelf) return
  const previous = shelf.name
  shelf.name = name
  try {
    await $fetch(`/api/shelves/${shelf.id}`, { method: 'PATCH', body: { name } })
  }
  catch (error) {
    shelf.name = previous
    toast.error(errorMessage(error, 'Umbenennen hat nicht geklappt.'))
  }
}

function renameShelf(name: string) {
  return history.record(() => renameShelfStep(name))
}

async function setSidePartsStep(payload: { side: Side, parts: number }) {
  const shelf = selectedShelf.value
  if (!shelf) return
  const previous = shelf.sides[payload.side]
  shelf.sides = { ...shelf.sides, [payload.side]: payload.parts }
  try {
    const result = await $fetch<{ removedPlaces: number }>(`/api/shelves/${shelf.id}/sides`, { method: 'PUT', body: payload })
    applyPrune(result.removedPlaces)
  }
  catch (error) {
    shelf.sides = { ...shelf.sides, [payload.side]: previous }
    toast.error(errorMessage(error, 'Aufteilen hat nicht geklappt.'))
  }
}

function setSideParts(payload: { side: Side, parts: number }) {
  return history.record(() => setSidePartsStep(payload))
}

async function deleteShelfByIdStep(id: number) {
  const index = plan.value.shelves.findIndex(candidate => candidate.id === id)
  if (index === -1) return
  const shelf = plan.value.shelves[index]!
  plan.value.shelves.splice(index, 1)
  try {
    const result = await $fetch<{ removedPlaces: number }>(`/api/shelves/${id}`, { method: 'DELETE' })
    applyPrune(result.removedPlaces)
  }
  catch (error) {
    plan.value.shelves.splice(index, 0, shelf)
    toast.error(errorMessage(error, 'Löschen hat nicht geklappt.'))
    throw error
  }
}

function deleteShelf() {
  const shelf = selectedShelf.value
  if (!shelf) return
  return history.record(async () => {
    await deleteShelfByIdStep(shelf.id)
    selected.value = []
  })
}

async function deleteWallByIdStep(id: number) {
  const index = plan.value.walls.findIndex(candidate => candidate.id === id)
  if (index === -1) return
  const wall = plan.value.walls[index]!
  plan.value.walls.splice(index, 1)
  try {
    await $fetch(`/api/walls/${id}`, { method: 'DELETE' })
  }
  catch (error) {
    plan.value.walls.splice(index, 0, wall)
    toast.error(errorMessage(error, 'Löschen hat nicht geklappt.'))
    throw error
  }
}

function deleteWall() {
  const wall = selectedWall.value
  if (!wall) return
  return history.record(async () => {
    await deleteWallByIdStep(wall.id)
    selected.value = []
  })
}

async function setEntranceStep(point: Point | null) {
  const previous = plan.value.entrance
  plan.value.entrance = point
  try {
    await $fetch(`/api/stores/${storeId}`, { method: 'PATCH', body: { entrance: point } })
  }
  catch (error) {
    plan.value.entrance = previous
    toast.error(errorMessage(error, 'Eingang konnte nicht gesetzt werden.'))
    throw error
  }
}

function setEntrance(point: Point) {
  return history.record(async () => {
    await setEntranceStep(point)
    selected.value = [{ kind: 'entrance', id: 0 }]
  })
}

async function setCheckoutStep(point: Point | null) {
  const previous = plan.value.checkout
  plan.value.checkout = point
  try {
    await $fetch(`/api/stores/${storeId}`, { method: 'PATCH', body: { checkout: point } })
  }
  catch (error) {
    plan.value.checkout = previous
    toast.error(errorMessage(error, 'Kasse konnte nicht gesetzt werden.'))
    throw error
  }
}

function setCheckout(point: Point) {
  return history.record(async () => {
    await setCheckoutStep(point)
    selected.value = [{ kind: 'checkout', id: 0 }]
  })
}

async function writeSnapshotStep(build: (snapshot: PlanSnapshot) => PlanSnapshot | null, fallback: string): Promise<boolean> {
  try {
    const current = await $fetch<PlanSnapshot>(`/api/stores/${storeId}/plan-snapshot`)
    const updated = build(current)
    if (!updated) return false
    const { snapshot, removedPlaces } = withoutStaleSections(updated)
    await $fetch(`/api/stores/${storeId}/plan-snapshot`, { method: 'PUT', body: snapshot })
    await reloadPlan()
    applyPrune(removedPlaces)
    return true
  }
  catch (error) {
    toast.error(errorMessage(error, fallback))
    return false
  }
}

function elementRectFromPlan(source: FloorPlan, kind: ElementKind, id: number) {
  if (kind === 'shelf') return source.shelves.find(shelf => shelf.id === id) ?? null
  if (kind === 'wall') return source.walls.find(wall => wall.id === id) ?? null
  if (kind === 'entrance') return source.entrance ? { ...source.entrance, width: 1, height: 1 } : null
  return source.checkout ? { ...source.checkout, width: 1, height: 1 } : null
}

async function moveSingleElementStep(element: ElementReference, dx: number, dy: number) {
  if (element.kind === 'shelf') {
    const shelf = plan.value.shelves.find(candidate => candidate.id === element.id)
    if (!shelf) return
    const previous = { x: shelf.x, y: shelf.y }
    shelf.x += dx
    shelf.y += dy
    try {
      const result = await $fetch<{ removedPlaces: number }>(`/api/shelves/${element.id}`, { method: 'PATCH', body: { x: shelf.x, y: shelf.y } })
      applyPrune(result.removedPlaces)
    }
    catch (error) {
      shelf.x = previous.x
      shelf.y = previous.y
      toast.error(errorMessage(error, 'Verschieben hat nicht geklappt.'))
    }
  }
  else if (element.kind === 'wall') {
    const wall = plan.value.walls.find(candidate => candidate.id === element.id)
    if (!wall) return
    const previous = { x: wall.x, y: wall.y }
    wall.x += dx
    wall.y += dy
    try {
      const result = await $fetch<{ removedPlaces: number }>(`/api/walls/${element.id}`, { method: 'PATCH', body: { x: wall.x, y: wall.y } })
      applyPrune(result.removedPlaces)
    }
    catch (error) {
      wall.x = previous.x
      wall.y = previous.y
      toast.error(errorMessage(error, 'Verschieben hat nicht geklappt.'))
    }
  }
  else if (element.kind === 'entrance' && plan.value.entrance) {
    await setEntranceStep({ x: plan.value.entrance.x + dx, y: plan.value.entrance.y + dy }).catch(() => {})
  }
  else if (element.kind === 'checkout' && plan.value.checkout) {
    await setCheckoutStep({ x: plan.value.checkout.x + dx, y: plan.value.checkout.y + dy }).catch(() => {})
  }
}

async function moveManyElementsStep(elements: ElementReference[], dx: number, dy: number) {
  const selectedShelfIds = new Set(elements.filter(element => element.kind === 'shelf').map(element => element.id))
  const selectedWallIds = new Set(elements.filter(element => element.kind === 'wall').map(element => element.id))
  const movesEntrance = elements.some(element => element.kind === 'entrance')
  const movesCheckout = elements.some(element => element.kind === 'checkout')
  const saved = await writeSnapshotStep(snapshot => ({
    ...snapshot,
    entrance: movesEntrance && snapshot.entrance ? { x: snapshot.entrance.x + dx, y: snapshot.entrance.y + dy } : snapshot.entrance,
    checkout: movesCheckout && snapshot.checkout ? { x: snapshot.checkout.x + dx, y: snapshot.checkout.y + dy } : snapshot.checkout,
    shelves: snapshot.shelves.map(shelf => selectedShelfIds.has(shelf.id) ? { ...shelf, x: shelf.x + dx, y: shelf.y + dy } : shelf),
    walls: snapshot.walls.map(wall => selectedWallIds.has(wall.id) ? { ...wall, x: wall.x + dx, y: wall.y + dy } : wall),
  }), 'Verschieben hat nicht geklappt.')
  if (saved) selected.value = elements
}

let moveInFlight = false

function moveSelectedElements(payload: { elements: ElementReference[], dx: number, dy: number }) {
  if ((payload.dx === 0 && payload.dy === 0) || payload.elements.length === 0 || moveInFlight) return
  if (!moveSelection(plan.value, payload.elements, payload.dx, payload.dy).moved) {
    toast.error('Dort ist kein Platz.')
    return
  }
  moveInFlight = true
  return history.record(async () => {
    if (payload.elements.length === 1) await moveSingleElementStep(payload.elements[0]!, payload.dx, payload.dy)
    else await moveManyElementsStep(payload.elements, payload.dx, payload.dy)
  }).finally(() => {
    moveInFlight = false
  })
}

function onMoveRejected() {
  toast.error('Dort ist kein Platz.')
}

async function copySelectionStep(elements: ElementReference[], dx: number, dy: number) {
  const copyable = elements.filter(element => element.kind === 'shelf' || element.kind === 'wall')
  if (copyable.length === 0) return
  const previousShelfIds = new Set(plan.value.shelves.map(shelf => shelf.id))
  const previousWallIds = new Set(plan.value.walls.map(wall => wall.id))
  const saved = await writeSnapshotStep((snapshot) => {
    const shelves = [...snapshot.shelves]
    const shelfSides = [...snapshot.shelfSides]
    const walls = [...snapshot.walls]
    let temporaryId = -1
    for (const element of copyable) {
      if (element.kind === 'shelf') {
        const source = snapshot.shelves.find(candidate => candidate.id === element.id)
        if (!source) continue
        const copyId = temporaryId--
        shelves.push({ id: copyId, name: nextShelfName(shelves.map(shelf => shelf.name)), x: source.x + dx, y: source.y + dy, width: source.width, height: source.height })
        for (const side of snapshot.shelfSides.filter(candidate => candidate.shelfId === source.id)) {
          shelfSides.push({ id: temporaryId--, shelfId: copyId, side: side.side, parts: side.parts })
        }
      }
      else {
        const source = snapshot.walls.find(candidate => candidate.id === element.id)
        if (!source) continue
        walls.push({ id: temporaryId--, x: source.x + dx, y: source.y + dy, width: source.width, height: source.height })
      }
    }
    return { ...snapshot, shelves, shelfSides, walls }
  }, 'Kopieren hat nicht geklappt.')
  if (!saved) return
  selected.value = [
    ...plan.value.shelves.filter(shelf => !previousShelfIds.has(shelf.id)).map(shelf => ({ kind: 'shelf' as const, id: shelf.id })),
    ...plan.value.walls.filter(wall => !previousWallIds.has(wall.id)).map(wall => ({ kind: 'wall' as const, id: wall.id })),
  ]
}

function copySelection(payload: { elements: ElementReference[], dx: number, dy: number }) {
  return history.record(() => copySelectionStep(payload.elements, payload.dx, payload.dy))
}

function selectionBoundingRect(elements: ElementReference[]) {
  const rects = elements
    .map(element => elementRectFromPlan(plan.value, element.kind, element.id))
    .filter((rect): rect is { x: number, y: number, width: number, height: number } => rect !== null)
  if (rects.length === 0) return null
  const minX = Math.min(...rects.map(rect => rect.x))
  const minY = Math.min(...rects.map(rect => rect.y))
  const maxX = Math.max(...rects.map(rect => rect.x + rect.width))
  const maxY = Math.max(...rects.map(rect => rect.y + rect.height))
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

function copiesFit(elements: ElementReference[], dy: number): boolean {
  return elements.every((element) => {
    const rect = elementRectFromPlan(plan.value, element.kind, element.id)
    return rect !== null && rectFits(plan.value, { x: rect.x, y: rect.y + dy, width: rect.width, height: rect.height })
  })
}

function duplicateSelection() {
  const copyable = selected.value.filter(element => element.kind === 'shelf' || element.kind === 'wall')
  const bounds = selectionBoundingRect(copyable)
  if (!bounds) return
  const offset = bounds.height + 1
  const dy = copiesFit(copyable, offset) ? offset : copiesFit(copyable, -offset) ? -offset : null
  if (dy === null) {
    toast.error('Kein Platz zum Duplizieren.')
    return
  }
  return history.record(() => copySelectionStep(copyable, 0, dy))
}

const canRotateSelection = computed(() => selected.value.length === 1 && (selected.value[0]!.kind === 'shelf' || selected.value[0]!.kind === 'wall'))

async function rotateShelfStep(shelfId: number) {
  const saved = await writeSnapshotStep((snapshot) => {
    const sourcePlan = snapshotFloorPlan(snapshot)
    const shelf = sourcePlan.shelves.find(candidate => candidate.id === shelfId)
    if (!shelf) return null
    const rotated = rotateShelf(shelf)
    if (!rectFits(sourcePlan, rotated, { shelfIds: [shelfId] })) {
      toast.error('Kein Platz zum Drehen.')
      return null
    }
    return {
      ...snapshot,
      shelves: snapshot.shelves.map(row => row.id === shelfId ? { ...row, width: rotated.width, height: rotated.height } : row),
      shelfSides: snapshot.shelfSides.map(row => row.shelfId === shelfId ? { ...row, side: rotateSide(row.side) } : row),
      places: snapshot.places.map(row => row.shelfId === shelfId ? rotatedSectionLocation(row, shelf) : row),
    }
  }, 'Drehen hat nicht geklappt.')
  if (saved) selected.value = [{ kind: 'shelf', id: shelfId }]
}

async function rotateWallStep(wallId: number) {
  const saved = await writeSnapshotStep((snapshot) => {
    const sourcePlan = snapshotFloorPlan(snapshot)
    const wall = sourcePlan.walls.find(candidate => candidate.id === wallId)
    if (!wall) return null
    const rotated = { ...wall, width: wall.height, height: wall.width }
    if (!rectFits(sourcePlan, rotated, { wallIds: [wallId] })) {
      toast.error('Kein Platz zum Drehen.')
      return null
    }
    return {
      ...snapshot,
      walls: snapshot.walls.map(row => row.id === wallId ? { ...row, width: rotated.width, height: rotated.height } : row),
    }
  }, 'Drehen hat nicht geklappt.')
  if (saved) selected.value = [{ kind: 'wall', id: wallId }]
}

function rotateSelection() {
  if (!canRotateSelection.value) return
  const element = selected.value[0]!
  return history.record(() => element.kind === 'shelf' ? rotateShelfStep(element.id) : rotateWallStep(element.id))
}

function deleteManyElementsStep(elements: ElementReference[]) {
  const removedShelfIds = new Set(elements.filter(element => element.kind === 'shelf').map(element => element.id))
  const removedWallIds = new Set(elements.filter(element => element.kind === 'wall').map(element => element.id))
  const removesEntrance = elements.some(element => element.kind === 'entrance')
  const removesCheckout = elements.some(element => element.kind === 'checkout')
  return writeSnapshotStep(snapshot => ({
    ...snapshot,
    entrance: removesEntrance ? null : snapshot.entrance,
    checkout: removesCheckout ? null : snapshot.checkout,
    shelves: snapshot.shelves.filter(row => !removedShelfIds.has(row.id)),
    shelfSides: snapshot.shelfSides.filter(row => !removedShelfIds.has(row.shelfId)),
    walls: snapshot.walls.filter(row => !removedWallIds.has(row.id)),
    places: snapshot.places.filter(row => !removedShelfIds.has(row.shelfId)),
  }), 'Löschen hat nicht geklappt.')
}

async function deleteSingleElementStep(element: ElementReference): Promise<boolean> {
  try {
    if (element.kind === 'shelf') await deleteShelfByIdStep(element.id)
    else if (element.kind === 'wall') await deleteWallByIdStep(element.id)
    else if (element.kind === 'entrance') await setEntranceStep(null)
    else await setCheckoutStep(null)
    return true
  }
  catch {
    return false
  }
}

function deleteSelection() {
  const elements = selected.value
  if (elements.length === 0) return
  return history.record(async () => {
    const deleted = elements.length === 1 ? await deleteSingleElementStep(elements[0]!) : await deleteManyElementsStep(elements)
    if (!deleted) return
    selected.value = []
    toast(`${elements.length} gelöscht – Strg+Z holt es zurück.`)
  })
}

async function applyResizeGrid(columns: number, rows: number) {
  try {
    await $fetch(`/api/stores/${storeId}`, { method: 'PATCH', body: { columns, rows } })
    await reloadPlan()
  }
  catch (error) {
    toast.error(errorMessage(error, 'Das Raster konnte nicht geändert werden.'))
  }
}

function requestResizeGrid(payload: { columns: number, rows: number }) {
  const impact = shrinkImpact(plan.value, payload.columns, payload.rows)
  if (shrinkImpactIsEmpty(impact)) {
    history.record(() => applyResizeGrid(payload.columns, payload.rows))
    return
  }
  pendingGridSize.value = payload
  shrinkImpactValue.value = impact
  shrinkDialogOpen.value = true
}

function confirmShrink() {
  const payload = pendingGridSize.value
  pendingGridSize.value = null
  if (!payload) return
  history.record(() => applyResizeGrid(payload.columns, payload.rows))
}

function cancelShrink() {
  pendingGridSize.value = null
}

async function tapSection(location: { shelfId: number, side: Side, part: number }) {
  if (tool.value !== 'products') return
  selectedSection.value = location
}

async function addProductToSectionStep(productId: number) {
  const location = selectedSection.value
  if (!location) return
  const product = productsData.value?.find(item => item.id === productId)
  if (!product) return
  const previousLocation = plan.value.places.find(item => item.productId === productId)
  const previousSection = previousLocation ? findSection(plan.value, previousLocation) : null
  const wasUnavailable = product.unavailableStoreIds.includes(storeId)

  const previousPlaces = plan.value.places.slice()
  plan.value.places = [
    ...plan.value.places.filter(item => item.productId !== productId),
    { id: previousLocation?.id ?? -Date.now(), productId, productName: product.name, shelfId: location.shelfId, side: location.side, part: location.part },
  ]

  try {
    const created = await $fetch<Place>(`/api/stores/${storeId}/places`, { method: 'PUT', body: { productId, shelfId: location.shelfId, side: location.side, part: location.part } })
    plan.value.places = [
      ...plan.value.places.filter(item => item.productId !== productId),
      created,
    ]
  }
  catch (error) {
    plan.value.places = previousPlaces
    toast.error(errorMessage(error, 'Produkt konnte nicht einsortiert werden.'))
    return
  }

  if (wasUnavailable) await refreshProducts()

  if (previousSection) toast(`${product.name}: von ${previousSection.label} hierher.`)
  else toast(`${product.name} einsortiert.`)
}

function addProductToSection(productId: number) {
  return history.record(() => addProductToSectionStep(productId))
}

async function createAndAddProductStep(name: string) {
  const location = selectedSection.value
  if (!location) return
  let created: { id: number, name: string }
  try {
    created = await $fetch<{ id: number, name: string }>('/api/products', { method: 'POST', body: { name } })
  }
  catch (error) {
    toast.error(errorMessage(error, 'Produkt konnte nicht angelegt werden.'))
    return
  }
  await refreshProducts()
  let place: Place
  try {
    place = await $fetch<Place>(`/api/stores/${storeId}/places`, { method: 'PUT', body: { productId: created.id, shelfId: location.shelfId, side: location.side, part: location.part } })
  }
  catch (error) {
    toast.error(errorMessage(error, 'Produkt konnte nicht einsortiert werden.'))
    return
  }
  plan.value.places = [...plan.value.places, place]
  toast(`${created.name} angelegt und hier einsortiert.`)
}

function createAndAddProduct(name: string) {
  return history.record(() => createAndAddProductStep(name))
}

async function removeProductFromSectionStep(productId: number) {
  const previous = plan.value.places.slice()
  const product = productsData.value?.find(item => item.id === productId)
  plan.value.places = plan.value.places.filter(item => item.productId !== productId)
  try {
    await $fetch(`/api/stores/${storeId}/places/${productId}`, { method: 'DELETE' })
  }
  catch (error) {
    plan.value.places = previous
    toast.error(errorMessage(error, 'Platz konnte nicht entfernt werden.'))
    return
  }
  if (product) toast(`${product.name} hat jetzt keinen Platz mehr.`)
}

function removeProductFromSection(productId: number) {
  return history.record(() => removeProductFromSectionStep(productId))
}

async function dropProductStep(payload: { shelfId: number, side: Side, part: number, productId: number }) {
  const section = findSection(plan.value, payload)
  if (!section || section.reachable === false) return
  const product = productsData.value?.find(item => item.id === payload.productId)
  if (!product) return
  const previousPlaces = plan.value.places.slice()
  plan.value.places = [
    ...plan.value.places.filter(item => item.productId !== payload.productId),
    { id: -Date.now(), productId: payload.productId, productName: product.name, shelfId: payload.shelfId, side: payload.side, part: payload.part },
  ]
  try {
    const created = await $fetch<Place>(`/api/stores/${storeId}/places`, { method: 'PUT', body: { productId: payload.productId, shelfId: payload.shelfId, side: payload.side, part: payload.part } })
    plan.value.places = [...plan.value.places.filter(item => item.productId !== payload.productId), created]
  }
  catch (error) {
    plan.value.places = previousPlaces
    toast.error(errorMessage(error, 'Produkt konnte nicht einsortiert werden.'))
    return
  }
  toast(`${product.name} → ${section.label}`)
}

function dropProduct(payload: { shelfId: number, side: Side, part: number, productId: number }) {
  return history.record(() => dropProductStep(payload))
}

async function markUnavailable(productId: number) {
  const previousPlaces = plan.value.places.slice()
  const previousProducts = productsData.value ?? []
  plan.value.places = plan.value.places.filter(item => item.productId !== productId)
  try {
    await $fetch(`/api/stores/${storeId}/unavailable`, { method: 'POST', body: { productId } })
  }
  catch (error) {
    plan.value.places = previousPlaces
    toast.error(errorMessage(error, 'Markierung konnte nicht gespeichert werden.'))
    return
  }
  await refreshProducts()
  const product = previousProducts.find(item => item.id === productId)
  if (product) toast(`${product.name}: gibt es in ${plan.value.name} nicht.`)
}

async function unmarkUnavailable(productId: number) {
  try {
    await $fetch(`/api/stores/${storeId}/unavailable/${productId}`, { method: 'DELETE' })
  }
  catch (error) {
    toast.error(errorMessage(error, 'Markierung konnte nicht entfernt werden.'))
    return
  }
  await refreshProducts()
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return true
  return target.closest('[role="listbox"], [role="menu"], [role="dialog"]') !== null
}

function isDialogOpen(): boolean {
  return document.querySelector('[role="dialog"][data-state="open"]') !== null
}

const toolShortcuts: Record<string, Tool> = { v: 'select', r: 'draw', w: 'wall', e: 'entrance', k: 'checkout', p: 'products', h: 'hand' }
const directTools: Tool[] = ['select', 'draw', 'wall', 'entrance', 'checkout']

onKeyStroke(' ', (event) => {
  if (!isDesktop.value || isTypingTarget(event.target) || isDialogOpen()) return
  event.preventDefault()
  spaceHeld.value = true
})

onKeyStroke(' ', (event) => {
  if (spaceHeld.value) event.preventDefault()
  spaceHeld.value = false
}, { eventName: 'keyup' })

useEventListener('blur', () => {
  spaceHeld.value = false
})

onKeyStroke('Escape', (event) => {
  if (!fullscreen.expanded.value || isTypingTarget(event.target) || isDialogOpen()) return
  if (isOnline.value && (selected.value.length > 0 || selectedSection.value)) return
  fullscreen.close()
})

function isEmptyTextField(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement && target.value === ''
}

onKeyStroke((event) => {
  if (!isDesktop.value || !isOnline.value || isDialogOpen()) return

  const key = event.key.toLowerCase()
  const modifier = event.metaKey || event.ctrlKey
  const editsElements = directTools.includes(tool.value)

  if (isTypingTarget(event.target)) {
    if (!modifier || !isEmptyTextField(event.target) || (key !== 'z' && key !== 'y')) return
  }

  if (modifier && key === 'z') {
    event.preventDefault()
    if (event.shiftKey) history.redo()
    else history.undo()
    return
  }
  if (modifier && key === 'y') {
    event.preventDefault()
    history.redo()
    return
  }
  if (modifier && key === 'a' && editsElements) {
    event.preventDefault()
    const all: ElementReference[] = [
      ...plan.value.shelves.map(shelf => ({ kind: 'shelf' as const, id: shelf.id })),
      ...plan.value.walls.map(wall => ({ kind: 'wall' as const, id: wall.id })),
      ...(plan.value.entrance ? [{ kind: 'entrance' as const, id: 0 }] : []),
      ...(plan.value.checkout ? [{ kind: 'checkout' as const, id: 0 }] : []),
    ]
    selected.value = all
    return
  }
  if (modifier && key === 'd') {
    event.preventDefault()
    duplicateSelection()
    return
  }
  if (modifier) return

  if (event.key === 'Escape') {
    selected.value = []
    selectedSection.value = null
    return
  }
  if (event.key === 'Delete' || event.key === 'Backspace') {
    if (selected.value.length > 0) deleteSelection()
    return
  }
  if (key === 'q' && selected.value.length === 1) {
    rotateSelection()
    return
  }
  if (selected.value.length > 0 && ['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
    event.preventDefault()
    const dx = key === 'arrowleft' ? -1 : key === 'arrowright' ? 1 : 0
    const dy = key === 'arrowup' ? -1 : key === 'arrowdown' ? 1 : 0
    moveSelectedElements({ elements: selected.value, dx, dy })
    return
  }
  if (key === '+' || key === '=') {
    viewport.zoomIn()
    return
  }
  if (key === '-') {
    viewport.zoomOut()
    return
  }
  if (key === '0') {
    viewport.resetToFit()
    return
  }
  const toolForKey = toolShortcuts[key]
  if (toolForKey) tool.value = toolForKey
})
</script>

<template>
  <div class="mx-auto w-full max-w-4xl space-y-6 px-4 py-8 md:mx-0 md:max-w-none md:space-y-0 md:px-0 md:py-0">
    <h1 class="text-title md:sr-only">
      {{ plan.name }}
    </h1>

    <ClientOnly>
      <p v-if="!isDesktop" class="rounded-md border border-line bg-surface-raised px-3 py-2 text-small text-muted-foreground">
        Bearbeiten am größeren Bildschirm.
      </p>
      <div v-if="!isDesktop">
        <ZoomablePlan
          :plan="plan"
          :places="plan.places"
          :store-name="plan.name"
        />
      </div>
      <div
        v-else
        class="grid md:grid-cols-[52px_1fr_340px] md:grid-rows-[1fr_30px]"
        :class="[fullscreen.expanded.value ? 'fixed inset-0 z-30 h-dvh bg-background' : 'md:h-[calc(100dvh-4rem)]', { 'opacity-60': !isOnline }]"
        :inert="!isOnline || undefined"
      >
        <PlanToolRail
          v-model:tool="tool"
          class="md:row-span-2"
          :can-undo="history.canUndo.value"
          :can-redo="history.canRedo.value"
          @undo="history.undo"
          @redo="history.redo"
        />

        <div
          ref="canvasWrapper"
          class="relative min-h-0 min-w-0"
          :class="canvasCursor"
          @wheel="onCanvasWheel"
          @mousedown="onCanvasMouseDown"
          @pointerdown.capture="onPanPointerDown"
          @pointermove="onPanPointerMove"
          @pointerup="onPanPointerUp"
          @pointercancel="onPanPointerUp"
        >
          <FloorPlanGrid
            class="h-full"
            :plan="plan"
            :tool="tool"
            :selected="selected"
            :default-shelf-size="defaultShelfSize"
            :places="plan.places"
            :selected-section="currentSection"
            :readonly="false"
            :store-name="plan.name"
            :view-box="viewport.viewBox.value"
            @create-shelf="createShelf"
            @create-wall="createWall"
            @resize-element="resizeElement"
            @plan-size="gridPixelSize = $event"
            @move-selection="moveSelectedElements"
            @copy-selection="copySelection"
            @move-rejected="onMoveRejected"
            @select="selected = $event"
            @set-entrance="setEntrance"
            @set-checkout="setCheckout"
            @tap-section="tapSection"
            @drop-product="dropProduct"
            @duplicate-selection="duplicateSelection"
            @rotate-selection="rotateSelection"
            @delete-selection="deleteSelection"
          />
          <div class="absolute right-2 top-2 flex items-center gap-2 rounded-md border border-line bg-surface-raised/90 px-2 py-1">
            <Button variant="ghost" size="icon-sm" aria-label="Verkleinern" @click="viewport.zoomOut">
              <Minus class="size-4" />
            </Button>
            <span class="w-10 text-center text-small tabular-nums text-muted-foreground">{{ viewport.zoomPercent.value }}%</span>
            <Button variant="ghost" size="icon-sm" aria-label="Vergrößern" @click="viewport.zoomIn">
              <Plus class="size-4" />
            </Button>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger as-child>
                  <Button variant="ghost" size="icon-sm" aria-label="Ganzer Plan" @click="viewport.resetToFit">
                    <Focus class="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">Ganzer Plan (0)</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger as-child>
                  <Button variant="ghost" size="icon-sm" :aria-label="fullscreenLabel" @click="fullscreen.toggle">
                    <component :is="fullscreen.expanded.value ? Minimize2 : Maximize2" class="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">{{ fullscreenLabel }}</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>

        <div class="w-full shrink-0 overflow-y-auto border-l border-line bg-surface-raised md:w-[340px]">
          <ShelfPanel
            v-if="selectedShelf"
            :shelf="selectedShelf"
            :plan="plan"
            @rename="renameShelf"
            @set-side-parts="setSideParts"
            @delete="deleteShelf"
          />
          <WallPanel
            v-else-if="selectedWall"
            @delete="deleteWall"
          />
          <ProductPlacePanel
            v-else-if="tool === 'products'"
            :section="currentSection"
            :products-here="productsHere"
            :products="(productsData ?? []).map(item => ({ id: item.id, name: item.name }))"
            :locate="locateProductStatus"
            :unplaced="unplacedProducts"
            :unavailable-here="unavailableHereProducts"
            @add="(payload) => addProductToSection(payload.productId)"
            @create-and-add="(payload) => createAndAddProduct(payload.name)"
            @remove-from-section="(payload) => removeProductFromSection(payload.productId)"
            @mark-unavailable="(payload) => markUnavailable(payload.productId)"
            @unmark-unavailable="(payload) => unmarkUnavailable(payload.productId)"
          />
          <PlanInfoPanel
            v-else
            :store-name="plan.name"
            :columns="plan.columns"
            :rows="plan.rows"
            :problems="problems"
            :unreachable-places="unreachablePlaceEntries"
            @resize-grid="requestResizeGrid"
          />
        </div>

        <PlanStatusLine
          :problems="problems"
          :placed-count="placedCount"
          :total-count="totalProductCount"
          :hint="toolHint"
        />
      </div>
    </ClientOnly>

    <GridShrinkDialog
      v-model:open="shrinkDialogOpen"
      :impact="shrinkImpactValue"
      @confirm="confirmShrink"
      @cancel="cancelShrink"
    />
  </div>
</template>
