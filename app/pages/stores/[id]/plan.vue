<script setup lang="ts">
import { onKeyStroke, useEventListener, useLocalStorage, useMediaQuery } from '@vueuse/core'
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
import { locateProduct } from '#shared/utils/location'
import { prunedToast, unreachablePlacements } from '#shared/utils/placements'
import NumberText from '~/components/NumberText.vue'
import CategoryPlacementPanel from '~/components/floor-plan/CategoryPlacementPanel.vue'
import FloorPlanGrid from '~/components/floor-plan/FloorPlanGrid.vue'
import FloorPlanToolbar from '~/components/floor-plan/FloorPlanToolbar.vue'
import GridShrinkDialog from '~/components/floor-plan/GridShrinkDialog.vue'
import OverridePanel from '~/components/floor-plan/OverridePanel.vue'
import PlanCheckList from '~/components/floor-plan/PlanCheckList.vue'
import ShelfPanel from '~/components/floor-plan/ShelfPanel.vue'
import WallPanel from '~/components/floor-plan/WallPanel.vue'
import ZoomablePlan from '~/components/floor-plan/ZoomablePlan.vue'
import { useIsOnline } from '~/composables/useIsOnline'

interface Placement { id: number, categoryId: number, categoryName: string, shelfId: number, side: Side, part: number }
interface Override { id: number, productId: number, productName: string, shelfId: number, side: Side, part: number }
interface PlanState extends FloorPlan { id: number, name: string, placements: Placement[], overrides: Override[] }
interface CategoryOption { id: number, name: string }
interface ProductOption { id: number, name: string, categoryId: number | null, unavailableStoreIds: number[] }
interface OverrideFormState { editingId: number | null, productId: number | null, unavailable: boolean, section: { shelfId: number, side: Side, part: number } | null }

interface SnapshotShelf { id: number, name: string, x: number, y: number, width: number, height: number }
interface SnapshotSide { id: number, shelfId: number, side: Side, parts: number }
interface SnapshotWall { id: number, x: number, y: number, width: number, height: number }
interface SnapshotPlacement { id: number, categoryId: number, shelfId: number, side: Side, part: number }
interface SnapshotOverrideRow { id: number, productId: number, shelfId: number, side: Side, part: number }
interface PlanSnapshot {
  columns: number
  rows: number
  entrance: Point | null
  checkout: Point | null
  shelves: SnapshotShelf[]
  shelfSides: SnapshotSide[]
  walls: SnapshotWall[]
  placements: SnapshotPlacement[]
  overrides: SnapshotOverrideRow[]
}

type Tool = 'draw' | 'wall' | 'entrance' | 'checkout' | 'categories' | 'overrides'

const route = useRoute()
const storeId = Number(route.params.id)

const { data } = await useFetch<PlanState>(`/api/stores/${storeId}`)
if (!data.value) {
  throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
}

useHead({ title: () => `Lageplan ${data.value!.name}` })

const { data: categoriesData } = await useFetch<CategoryOption[]>('/api/categories')
const { data: productsData } = await useFetch<ProductOption[]>('/api/products')

const plan = ref<PlanState>(data.value)
const tool = ref<Tool>('draw')
const selected = ref<ElementReference[]>([])
const selectedCategoryId = ref<number | null>(null)
const overrideForm = ref<OverrideFormState | null>(null)
const pendingGridSize = ref<{ columns: number, rows: number } | null>(null)
const shrinkDialogOpen = ref(false)
const shrinkImpactValue = ref<ShrinkImpact | null>(null)
const defaultShelfSize = ref({ width: 6, height: 2 })

watch(tool, () => {
  overrideForm.value = null
  selected.value = []
  selectedCategoryId.value = null
})

async function reloadPlan() {
  const refreshed = await $fetch<PlanState>(`/api/stores/${storeId}`)
  plan.value = refreshed
  selected.value = []
  selectedCategoryId.value = null
}

const history = usePlanHistory(storeId, reloadPlan)

const selectedShelf = computed(() => selected.value.length === 1 && selected.value[0]!.kind === 'shelf' ? plan.value.shelves.find(shelf => shelf.id === selected.value[0]!.id) ?? null : null)
const selectedWall = computed(() => selected.value.length === 1 && selected.value[0]!.kind === 'wall' ? plan.value.walls.find(wall => wall.id === selected.value[0]!.id) ?? null : null)
const problems = computed(() => reachability(plan.value))
const placementCheckListEntries = computed(() => unreachablePlacements(plan.value, plan.value.placements).map(item => ({ categoryId: item.categoryId, categoryName: item.categoryName })))

const placedCategories = computed(() => plan.value.placements.map((item) => {
  const section = findSection(plan.value, item)
  return {
    categoryId: item.categoryId,
    categoryName: item.categoryName,
    label: section?.label ?? '',
    unreachable: section?.reachable === false,
  }
}))

const overrideRows = computed(() => plan.value.overrides.map((item) => {
  const section = findSection(plan.value, item)
  return {
    id: item.id,
    productId: item.productId,
    productName: item.productName,
    shelfId: item.shelfId,
    side: item.side,
    part: item.part,
    label: section?.label ?? '',
  }
}))

const overrideFormProductCategoryText = computed(() => {
  const form = overrideForm.value
  if (!form || form.productId === null) return null
  const product = productsData.value?.find(item => item.id === form.productId)
  if (!product) return null
  if (product.categoryId === null) return 'Ohne Kategorie.'
  const section = locateProduct({ id: product.id, categoryId: product.categoryId }, plan.value, plan.value.placements)
  return section ? `Laut Kategorie: ${section.label}` : 'Kategorie hier nicht platziert.'
})

const overrideFormSectionLabel = computed(() => {
  const section = overrideForm.value?.section
  if (!section) return null
  return findSection(plan.value, section)?.label ?? null
})

const overrideFormReplacesText = computed(() => {
  const form = overrideForm.value
  if (!form || form.productId === null) return null
  const existing = plan.value.overrides.find(item => item.productId === form.productId && item.id !== form.editingId)
  if (!existing) return null
  const label = findSection(plan.value, existing)?.label
  return label ? `Ersetzt die bestehende Ausnahme: ${label}.` : null
})

const canSaveOverride = computed(() => {
  const form = overrideForm.value
  if (!form || form.productId === null) return false
  return form.unavailable || form.section !== null
})

const overrideFormView = computed(() => overrideForm.value === null
  ? null
  : {
      productId: overrideForm.value.productId,
      unavailable: overrideForm.value.unavailable,
      categoryLocationText: overrideFormProductCategoryText.value,
      sectionLabel: overrideFormSectionLabel.value,
      replacesText: overrideFormReplacesText.value,
      canSave: canSaveOverride.value,
    })

const unavailableHereRows = computed(() => (productsData.value ?? [])
  .filter(item => item.unavailableStoreIds.includes(storeId))
  .map(item => ({ productId: item.id, productName: item.name })))

const isDesktop = useMediaQuery('(min-width: 768px)')
const isOnline = useIsOnline()

const panelCollapsed = useLocalStorage('haze.planPanelCollapsed', false)

const gridPixelSize = ref<{ width: number, height: number } | null>(null)
const planSize = computed(() => gridPixelSize.value ?? { width: plan.value.columns * 24, height: plan.value.rows * 24 })
const viewport = usePlanViewport(planSize)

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
let lastPanClient: { x: number, y: number } | null = null

function onPanPointerDown(event: PointerEvent) {
  if (!spaceHeld.value || event.button !== 0) return
  event.preventDefault()
  event.stopPropagation()
  panning.value = true
  lastPanClient = { x: event.clientX, y: event.clientY }
  ;(event.currentTarget as Element).setPointerCapture?.(event.pointerId)
}

function onPanPointerMove(event: PointerEvent) {
  if (!panning.value || !lastPanClient) return
  const svg = canvasWrapper.value?.querySelector('svg')
  const rect = svg?.getBoundingClientRect()
  if (!rect || rect.width === 0) return
  const box = viewport.viewBox.value.split(' ').map(Number)
  const boxWidth = box[2] ?? planSize.value.width
  const boxHeight = box[3] ?? planSize.value.height
  const dxClient = event.clientX - lastPanClient.x
  const dyClient = event.clientY - lastPanClient.y
  lastPanClient = { x: event.clientX, y: event.clientY }
  viewport.pan(-dxClient * (boxWidth / rect.width), -dyClient * (boxHeight / rect.height))
}

function onPanPointerUp() {
  panning.value = false
  lastPanClient = null
}

const toolHints: Record<Tool, string> = {
  draw: 'Klick auf freie Fläche setzt ein Regal in der letzten Größe, Ziehen zeichnet ein neues. Regale und Wände lassen sich anfassen und verschieben.',
  wall: 'Klick setzt ein einzelnes Feld, Ziehen zeichnet eine Wand als Linie (1 Kästchen dick).',
  entrance: 'Klick setzt den Eingang. Bestehenden Eingang einfach ziehen.',
  checkout: 'Klick setzt die Kasse. Bestehende Kasse einfach ziehen.',
  categories: 'Kategorie wählen, dann auf einen Abschnitt klicken.',
  overrides: 'Produkt wählen, dann auf einen Abschnitt klicken oder „Gibt es hier nicht“ markieren.',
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

function applyPrune(removedPlacements: number, removedExceptions: number) {
  const message = prunedToast(removedPlacements, removedExceptions)
  if (!message) return
  const stalePlacementIds = new Set(
    plan.value.placements
      .filter(item => findSection(plan.value, item) === null)
      .map(item => item.id),
  )
  plan.value.placements = plan.value.placements.filter(item => !stalePlacementIds.has(item.id))
  const staleOverrideIds = new Set(
    plan.value.overrides
      .filter(item => findSection(plan.value, item) === null)
      .map(item => item.id),
  )
  plan.value.overrides = plan.value.overrides.filter(item => !staleOverrideIds.has(item.id))
  toast(markRaw(NumberText), { componentProps: { text: message } })
}

async function createShelfStep(rectangle: { x: number, y: number, width: number, height: number }) {
  defaultShelfSize.value = { width: rectangle.width, height: rectangle.height }
  try {
    const { removedPlacements, removedExceptions, ...created } = await $fetch<ShelfRect & { removedPlacements: number, removedExceptions: number }>('/api/shelves', { method: 'POST', body: { storeId, ...rectangle } })
    plan.value.shelves.push(created)
    selected.value = [{ kind: 'shelf', id: created.id }]
    applyPrune(removedPlacements, removedExceptions)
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
    const { removedPlacements, removedExceptions, ...created } = await $fetch<WallRect & { removedPlacements: number, removedExceptions: number }>('/api/walls', { method: 'POST', body: { storeId, ...rectangle } })
    plan.value.walls.push(created)
    selected.value = [{ kind: 'wall', id: created.id }]
    applyPrune(removedPlacements, removedExceptions)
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
    const result = await $fetch<{ removedPlacements: number, removedExceptions: number }>(`/api/${payload.kind === 'shelf' ? 'shelves' : 'walls'}/${payload.id}`, { method: 'PATCH', body: rectangle })
    applyPrune(result.removedPlacements, result.removedExceptions)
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
    const result = await $fetch<{ removedPlacements: number, removedExceptions: number }>(`/api/shelves/${shelf.id}/sides`, { method: 'PUT', body: payload })
    applyPrune(result.removedPlacements, result.removedExceptions)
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
    const result = await $fetch<{ removedPlacements: number, removedExceptions: number }>(`/api/shelves/${id}`, { method: 'DELETE' })
    applyPrune(result.removedPlacements, result.removedExceptions)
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
    const { snapshot, removedPlacements, removedExceptions } = withoutStaleSections(updated)
    await $fetch(`/api/stores/${storeId}/plan-snapshot`, { method: 'PUT', body: snapshot })
    await reloadPlan()
    applyPrune(removedPlacements, removedExceptions)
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
      const result = await $fetch<{ removedPlacements: number, removedExceptions: number }>(`/api/shelves/${element.id}`, { method: 'PATCH', body: { x: shelf.x, y: shelf.y } })
      applyPrune(result.removedPlacements, result.removedExceptions)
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
      const result = await $fetch<{ removedPlacements: number, removedExceptions: number }>(`/api/walls/${element.id}`, { method: 'PATCH', body: { x: wall.x, y: wall.y } })
      applyPrune(result.removedPlacements, result.removedExceptions)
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
      placements: snapshot.placements.map(row => row.shelfId === shelfId ? rotatedSectionLocation(row, shelf) : row),
      overrides: snapshot.overrides.map(row => row.shelfId === shelfId ? rotatedSectionLocation(row, shelf) : row),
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
    placements: snapshot.placements.filter(row => !removedShelfIds.has(row.shelfId)),
    overrides: snapshot.overrides.filter(row => !removedShelfIds.has(row.shelfId)),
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

function selectCategory(categoryId: number) {
  selectedCategoryId.value = categoryId
}

function startAddOverride() {
  overrideForm.value = { editingId: null, productId: null, unavailable: false, section: null }
}

function startEditOverride(row: { id: number, productId: number, shelfId: number, side: Side, part: number }) {
  overrideForm.value = {
    editingId: row.id,
    productId: row.productId,
    unavailable: false,
    section: { shelfId: row.shelfId, side: row.side, part: row.part },
  }
}

function toggleOverrideUnavailable(value: boolean) {
  if (!overrideForm.value) return
  overrideForm.value = { ...overrideForm.value, unavailable: value }
}

async function unmarkUnavailable(productId: number) {
  const previousProducts = productsData.value ?? []
  const product = previousProducts.find(item => item.id === productId)
  if (!product) return
  productsData.value = previousProducts.map(item => item.id === productId ? { ...item, unavailableStoreIds: item.unavailableStoreIds.filter(id => id !== storeId) } : item)
  try {
    await $fetch(`/api/stores/${storeId}/unavailable/${productId}`, { method: 'DELETE' })
  }
  catch (error) {
    productsData.value = previousProducts
    toast.error(errorMessage(error, 'Markierung konnte nicht entfernt werden.'))
  }
}

function cancelOverrideForm() {
  overrideForm.value = null
}

function selectOverrideFormProduct(productId: number | null) {
  if (!overrideForm.value) return
  const marked = productId !== null && (productsData.value?.find(item => item.id === productId)?.unavailableStoreIds.includes(storeId) ?? false)
  overrideForm.value = { ...overrideForm.value, productId, unavailable: marked }
}

async function tapSection(location: { shelfId: number, side: Side, part: number }) {
  if (tool.value === 'overrides') {
    tapOverrideSection(location)
    return
  }
  await tapCategorySection(location)
}

async function tapCategorySectionStep(location: { shelfId: number, side: Side, part: number }) {
  const categoryId = selectedCategoryId.value
  if (categoryId === null) return
  const category = categoriesData.value?.find(item => item.id === categoryId)
  if (!category) return

  const section = findSection(plan.value, location)
  if (!section || section.reachable === false) return

  const existing = plan.value.placements.find(item => item.categoryId === categoryId) ?? null
  const isSameSection = existing !== null
    && existing.shelfId === location.shelfId
    && existing.side === location.side
    && existing.part === location.part

  const previous = plan.value.placements.slice()

  if (isSameSection && existing) {
    plan.value.placements = plan.value.placements.filter(item => item.categoryId !== categoryId)
    try {
      await $fetch(`/api/placements/${existing.id}`, { method: 'DELETE' })
    }
    catch (error) {
      plan.value.placements = previous
      toast.error(errorMessage(error, 'Platzierung konnte nicht entfernt werden.'))
    }
    return
  }

  const optimisticId = existing?.id ?? -Date.now()
  plan.value.placements = [
    ...plan.value.placements.filter(item => item.categoryId !== categoryId),
    { id: optimisticId, categoryId, categoryName: category.name, shelfId: location.shelfId, side: location.side, part: location.part },
  ]
  try {
    const created = await $fetch<Placement>('/api/placements', {
      method: 'POST',
      body: { storeId, categoryId, shelfId: location.shelfId, side: location.side, part: location.part },
    })
    plan.value.placements = [
      ...plan.value.placements.filter(item => item.categoryId !== categoryId),
      { id: created.id, categoryId, categoryName: category.name, shelfId: location.shelfId, side: location.side, part: location.part },
    ]
  }
  catch (error) {
    plan.value.placements = previous
    toast.error(errorMessage(error, 'Kategorie konnte nicht platziert werden.'))
  }
}

function tapCategorySection(location: { shelfId: number, side: Side, part: number }) {
  return history.record(() => tapCategorySectionStep(location))
}

async function removeCategoryPlacementStep(categoryId: number) {
  const existing = plan.value.placements.find(item => item.categoryId === categoryId)
  if (!existing) return
  const previous = plan.value.placements.slice()
  plan.value.placements = plan.value.placements.filter(item => item.categoryId !== categoryId)
  try {
    await $fetch(`/api/placements/${existing.id}`, { method: 'DELETE' })
  }
  catch (error) {
    plan.value.placements = previous
    toast.error(errorMessage(error, 'Platzierung konnte nicht entfernt werden.'))
  }
}

function removeCategoryPlacement(categoryId: number) {
  return history.record(() => removeCategoryPlacementStep(categoryId))
}

function tapOverrideSection(location: { shelfId: number, side: Side, part: number }) {
  const form = overrideForm.value
  if (!form || form.productId === null) return
  const section = findSection(plan.value, location)
  if (!section || section.reachable === false) return
  overrideForm.value = { ...form, section: location }
}

async function saveOverrideForm() {
  const form = overrideForm.value
  if (!form || form.productId === null) return
  const product = productsData.value?.find(item => item.id === form.productId)
  if (!product) return

  if (form.unavailable) {
    await saveUnavailableForm(form.productId, product, form.editingId)
    return
  }

  if (form.section === null) return
  const productId = form.productId
  const section = form.section
  const editingId = form.editingId
  const previous = plan.value.overrides.slice()
  const originalRow = editingId === null ? null : previous.find(item => item.id === editingId) ?? null
  const optimisticId = previous.find(item => item.productId === productId)?.id ?? editingId ?? -Date.now()

  plan.value.overrides = [
    ...plan.value.overrides.filter(item => item.productId !== productId && item.id !== editingId),
    { id: optimisticId, productId, productName: product.name, shelfId: section.shelfId, side: section.side, part: section.part },
  ]
  overrideForm.value = null

  let created: Override
  try {
    created = await $fetch<Override>('/api/overrides', {
      method: 'POST',
      body: { storeId, productId, shelfId: section.shelfId, side: section.side, part: section.part },
    })
  }
  catch (error) {
    plan.value.overrides = previous
    toast.error(errorMessage(error, 'Ausnahme konnte nicht gespeichert werden.'))
    return
  }
  plan.value.overrides = [
    ...plan.value.overrides.filter(item => item.productId !== productId && item.id !== editingId),
    { id: created.id, productId, productName: product.name, shelfId: section.shelfId, side: section.side, part: section.part },
  ]
  await removeMarkAfterOverride(productId)

  if (!originalRow || originalRow.productId === productId) return
  try {
    await $fetch(`/api/overrides/${originalRow.id}`, { method: 'DELETE' })
  }
  catch (error) {
    plan.value.overrides = [...plan.value.overrides, originalRow]
    toast.error(errorMessage(error, 'Alte Ausnahme konnte nicht entfernt werden.'))
  }
}

async function saveUnavailableForm(productId: number, product: ProductOption, editingId: number | null) {
  const previousOverrides = plan.value.overrides.slice()
  const previousProducts = productsData.value ?? []
  const originalRow = editingId === null ? null : previousOverrides.find(item => item.id === editingId) ?? null
  const nextStoreIds = product.unavailableStoreIds.includes(storeId)
    ? product.unavailableStoreIds
    : [...product.unavailableStoreIds, storeId]

  plan.value.overrides = plan.value.overrides.filter(item => item.productId !== productId && item.id !== editingId)
  productsData.value = previousProducts.map(item => item.id === productId ? { ...item, unavailableStoreIds: nextStoreIds } : item)
  overrideForm.value = null

  try {
    await $fetch(`/api/stores/${storeId}/unavailable`, { method: 'POST', body: { productId } })
  }
  catch (error) {
    plan.value.overrides = previousOverrides
    productsData.value = previousProducts
    toast.error(errorMessage(error, 'Markierung konnte nicht gespeichert werden.'))
    return
  }

  if (!originalRow || originalRow.productId === productId) return
  try {
    await $fetch(`/api/overrides/${originalRow.id}`, { method: 'DELETE' })
  }
  catch (error) {
    plan.value.overrides = [...plan.value.overrides, originalRow]
    toast.error(errorMessage(error, 'Alte Ausnahme konnte nicht entfernt werden.'))
  }
}

async function removeMarkAfterOverride(productId: number) {
  const marked = productsData.value?.find(item => item.id === productId)?.unavailableStoreIds.includes(storeId) ?? false
  if (!marked) return
  const previousProducts = productsData.value ?? []
  productsData.value = previousProducts.map(item => item.id === productId ? { ...item, unavailableStoreIds: item.unavailableStoreIds.filter(id => id !== storeId) } : item)
  try {
    await $fetch(`/api/stores/${storeId}/unavailable/${productId}`, { method: 'DELETE' })
  }
  catch (error) {
    productsData.value = previousProducts
    toast.error(errorMessage(error, 'Markierung konnte nicht entfernt werden.'))
  }
}

async function deleteOverride(overrideId: number) {
  const previous = plan.value.overrides.slice()
  plan.value.overrides = plan.value.overrides.filter(item => item.id !== overrideId)
  try {
    await $fetch(`/api/overrides/${overrideId}`, { method: 'DELETE' })
  }
  catch (error) {
    plan.value.overrides = previous
    toast.error(errorMessage(error, 'Ausnahme konnte nicht entfernt werden.'))
  }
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

const toolShortcuts: Record<string, Tool> = { r: 'draw', w: 'wall', e: 'entrance', k: 'checkout', c: 'categories', x: 'overrides' }
const directTools: Tool[] = ['draw', 'wall', 'entrance', 'checkout']

onKeyStroke(' ', (event) => {
  if (!isDesktop.value || isTypingTarget(event.target) || isDialogOpen()) return
  event.preventDefault()
  spaceHeld.value = true
})

onKeyStroke(' ', () => {
  spaceHeld.value = false
}, { eventName: 'keyup' })

useEventListener('blur', () => {
  spaceHeld.value = false
})

onKeyStroke((event) => {
  if (!isDesktop.value || !isOnline.value || isTypingTarget(event.target) || isDialogOpen()) return

  const key = event.key.toLowerCase()
  const modifier = event.metaKey || event.ctrlKey
  const editsElements = directTools.includes(tool.value)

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
    selectedCategoryId.value = null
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
  <div class="mx-auto w-full max-w-4xl space-y-6 px-4 py-8 md:flex md:h-[calc(100dvh-4rem)] md:max-w-none md:flex-col md:gap-3 md:space-y-0 md:py-4">
    <h1 class="text-title md:sr-only">
      {{ plan.name }}
    </h1>

    <ClientOnly>
      <p v-if="!isDesktop" class="rounded-md border border-line bg-surface-raised px-3 py-2 text-small text-muted-foreground">
        Bearbeiten am größeren Bildschirm.
      </p>
      <template v-else>
        <div :class="{ 'opacity-60': !isOnline }" :inert="!isOnline || undefined">
          <FloorPlanToolbar
            v-model:tool="tool"
            :columns="plan.columns"
            :rows="plan.rows"
            :can-undo="history.canUndo.value"
            :can-redo="history.canRedo.value"
            :zoom-percent="viewport.zoomPercent.value"
            :panel-collapsed="panelCollapsed"
            @resize-grid="requestResizeGrid"
            @undo="history.undo"
            @redo="history.redo"
            @zoom-in="viewport.zoomIn"
            @zoom-out="viewport.zoomOut"
            @zoom-reset="viewport.resetToFit"
            @toggle-panel="panelCollapsed = !panelCollapsed"
          />
        </div>
        <p class="h-5 truncate text-small text-muted-foreground">
          {{ toolHint }}
        </p>
      </template>

      <div
        class="grid gap-6 md:flex md:min-h-0 md:flex-1 md:flex-row md:gap-4"
        :class="{ 'opacity-60': isDesktop && !isOnline }"
        :inert="(isDesktop && !isOnline) || undefined"
      >
        <ZoomablePlan
          v-if="!isDesktop"
          :plan="plan"
          :placements="plan.placements"
          :store-name="plan.name"
        />
        <div
          v-else
          ref="canvasWrapper"
          class="relative min-h-0 min-w-0 flex-1"
          :class="panning ? 'cursor-grabbing' : spaceHeld ? 'cursor-grab' : ''"
          @wheel="onCanvasWheel"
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
            :placements="plan.placements"
            :selected-category-id="selectedCategoryId"
            :override-form-active="overrideForm !== null && overrideForm.productId !== null"
            :chosen-override-section="overrideForm?.section ?? null"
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
            @duplicate-selection="duplicateSelection"
            @rotate-selection="rotateSelection"
            @delete-selection="deleteSelection"
          />
        </div>
        <div v-if="isDesktop && !panelCollapsed" class="w-full shrink-0 overflow-y-auto md:w-[300px]">
          <ShelfPanel
            v-if="selectedShelf"
            :shelf="selectedShelf"
            :plan="plan"
            @rename="renameShelf"
            @set-side-parts="setSideParts"
            @delete="deleteShelf"
          />
          <WallPanel
            v-if="selectedWall"
            @delete="deleteWall"
          />
          <CategoryPlacementPanel
            v-if="tool === 'categories'"
            :categories="categoriesData ?? []"
            :placed="placedCategories"
            :selected-category-id="selectedCategoryId"
            @select="selectCategory"
            @remove="removeCategoryPlacement"
          />
          <OverridePanel
            v-if="tool === 'overrides'"
            :products="productsData ?? []"
            :overrides="overrideRows"
            :unavailable="unavailableHereRows"
            :form="overrideFormView"
            @add="startAddOverride"
            @edit="startEditOverride"
            @delete="deleteOverride"
            @select-product="selectOverrideFormProduct"
            @toggle-unavailable="toggleOverrideUnavailable"
            @save="saveOverrideForm"
            @cancel="cancelOverrideForm"
            @unmark="unmarkUnavailable"
          />
        </div>
      </div>
    </ClientOnly>

    <PlanCheckList :problems="problems" :unreachable-placements="placementCheckListEntries" />

    <GridShrinkDialog
      v-model:open="shrinkDialogOpen"
      :impact="shrinkImpactValue"
      @confirm="confirmShrink"
      @cancel="cancelShrink"
    />
  </div>
</template>
