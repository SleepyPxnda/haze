<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import { toast } from 'vue-sonner'
import { findSection, reachability } from '#shared/utils/floorPlan'
import type { FloorPlan, Point, ShelfRectangle as ShelfRect, Side, WallRectangle as WallRect } from '#shared/utils/floorPlan'
import { unreachablePlacements } from '#shared/utils/placements'
import CategoryPlacementPanel from '~/components/floor-plan/CategoryPlacementPanel.vue'
import FloorPlanGrid from '~/components/floor-plan/FloorPlanGrid.vue'
import FloorPlanToolbar from '~/components/floor-plan/FloorPlanToolbar.vue'
import PlanCheckList from '~/components/floor-plan/PlanCheckList.vue'
import ShelfPanel from '~/components/floor-plan/ShelfPanel.vue'
import WallPanel from '~/components/floor-plan/WallPanel.vue'

interface Placement { id: number, categoryId: number, categoryName: string, shelfId: number, side: Side, part: number }
interface PlanState extends FloorPlan { id: number, name: string, placements: Placement[] }
interface Selection { kind: 'shelf' | 'wall', id: number }
interface CategoryOption { id: number, name: string }

const route = useRoute()
const storeId = Number(route.params.id)

const { data } = await useFetch<PlanState>(`/api/stores/${storeId}`)
if (!data.value) {
  throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
}

const { data: categoriesData } = await useFetch<CategoryOption[]>('/api/categories')

const plan = ref<PlanState>(data.value)
const tool = ref<'draw' | 'wall' | 'select' | 'entrance' | 'checkout' | 'categories'>('select')
const selected = ref<Selection | null>(null)
const selectedCategoryId = ref<number | null>(null)

const selectedShelf = computed(() => selected.value?.kind === 'shelf' ? plan.value.shelves.find(shelf => shelf.id === selected.value!.id) ?? null : null)
const selectedWall = computed(() => selected.value?.kind === 'wall' ? plan.value.walls.find(wall => wall.id === selected.value!.id) ?? null : null)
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

const isDesktop = useMediaQuery('(min-width: 768px)')

function errorMessage(error: unknown, fallback: string): string {
  const statusMessage = (error as { data?: { statusMessage?: string } })?.data?.statusMessage
  return statusMessage ?? fallback
}

function applyPlacementPrune(removedPlacements: number) {
  if (removedPlacements <= 0) return
  const staleIds = new Set(
    plan.value.placements
      .filter(item => findSection(plan.value, item) === null)
      .map(item => item.id),
  )
  plan.value.placements = plan.value.placements.filter(item => !staleIds.has(item.id))
  toast(removedPlacements === 1 ? '1 Platzierung entfernt.' : `${removedPlacements} Platzierungen entfernt.`)
}

async function createShelf(rectangle: { x: number, y: number, width: number, height: number }) {
  try {
    const { removedPlacements, ...created } = await $fetch<ShelfRect & { removedPlacements: number }>('/api/shelves', { method: 'POST', body: { storeId, ...rectangle } })
    plan.value.shelves.push(created)
    applyPlacementPrune(removedPlacements)
  }
  catch (error) {
    toast.error(errorMessage(error, 'Regal konnte nicht angelegt werden.'))
  }
}

async function moveShelf(payload: { id: number, x: number, y: number }) {
  const shelf = plan.value.shelves.find(candidate => candidate.id === payload.id)
  if (!shelf) return
  const previous = { x: shelf.x, y: shelf.y }
  shelf.x = payload.x
  shelf.y = payload.y
  try {
    const result = await $fetch<{ removedPlacements: number }>(`/api/shelves/${payload.id}`, { method: 'PATCH', body: { x: payload.x, y: payload.y } })
    applyPlacementPrune(result.removedPlacements)
  }
  catch (error) {
    shelf.x = previous.x
    shelf.y = previous.y
    toast.error(errorMessage(error, 'Verschieben hat nicht geklappt.'))
  }
}

async function resizeShelf(payload: { id: number, x: number, y: number, width: number, height: number }) {
  const shelf = plan.value.shelves.find(candidate => candidate.id === payload.id)
  if (!shelf) return
  const previous = { x: shelf.x, y: shelf.y, width: shelf.width, height: shelf.height }
  shelf.x = payload.x
  shelf.y = payload.y
  shelf.width = payload.width
  shelf.height = payload.height
  try {
    const result = await $fetch<{ removedPlacements: number }>(`/api/shelves/${payload.id}`, { method: 'PATCH', body: { x: payload.x, y: payload.y, width: payload.width, height: payload.height } })
    applyPlacementPrune(result.removedPlacements)
  }
  catch (error) {
    Object.assign(shelf, previous)
    toast.error(errorMessage(error, 'Verändern hat nicht geklappt.'))
  }
}

async function renameShelf(name: string) {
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

async function setSideParts(payload: { side: Side, parts: number }) {
  const shelf = selectedShelf.value
  if (!shelf) return
  const previous = shelf.sides[payload.side]
  shelf.sides = { ...shelf.sides, [payload.side]: payload.parts }
  try {
    const result = await $fetch<{ removedPlacements: number }>(`/api/shelves/${shelf.id}/sides`, { method: 'PUT', body: payload })
    applyPlacementPrune(result.removedPlacements)
  }
  catch (error) {
    shelf.sides = { ...shelf.sides, [payload.side]: previous }
    toast.error(errorMessage(error, 'Aufteilen hat nicht geklappt.'))
  }
}

async function deleteShelf() {
  const shelf = selectedShelf.value
  if (!shelf) return
  const index = plan.value.shelves.findIndex(candidate => candidate.id === shelf.id)
  plan.value.shelves.splice(index, 1)
  selected.value = null
  try {
    const result = await $fetch<{ removedPlacements: number }>(`/api/shelves/${shelf.id}`, { method: 'DELETE' })
    applyPlacementPrune(result.removedPlacements)
  }
  catch (error) {
    plan.value.shelves.splice(index, 0, shelf)
    toast.error(errorMessage(error, 'Löschen hat nicht geklappt.'))
  }
}

async function createWall(rectangle: { x: number, y: number, width: number, height: number }) {
  try {
    const { removedPlacements, ...created } = await $fetch<WallRect & { removedPlacements: number }>('/api/walls', { method: 'POST', body: { storeId, ...rectangle } })
    plan.value.walls.push(created)
    applyPlacementPrune(removedPlacements)
  }
  catch (error) {
    toast.error(errorMessage(error, 'Wand konnte nicht angelegt werden.'))
  }
}

async function moveWall(payload: { id: number, x: number, y: number }) {
  const wall = plan.value.walls.find(candidate => candidate.id === payload.id)
  if (!wall) return
  const previous = { x: wall.x, y: wall.y }
  wall.x = payload.x
  wall.y = payload.y
  try {
    const result = await $fetch<{ removedPlacements: number }>(`/api/walls/${payload.id}`, { method: 'PATCH', body: { x: payload.x, y: payload.y } })
    applyPlacementPrune(result.removedPlacements)
  }
  catch (error) {
    wall.x = previous.x
    wall.y = previous.y
    toast.error(errorMessage(error, 'Verschieben hat nicht geklappt.'))
  }
}

async function resizeWall(payload: { id: number, x: number, y: number, width: number, height: number }) {
  const wall = plan.value.walls.find(candidate => candidate.id === payload.id)
  if (!wall) return
  const previous = { x: wall.x, y: wall.y, width: wall.width, height: wall.height }
  wall.x = payload.x
  wall.y = payload.y
  wall.width = payload.width
  wall.height = payload.height
  try {
    const result = await $fetch<{ removedPlacements: number }>(`/api/walls/${payload.id}`, { method: 'PATCH', body: { x: payload.x, y: payload.y, width: payload.width, height: payload.height } })
    applyPlacementPrune(result.removedPlacements)
  }
  catch (error) {
    Object.assign(wall, previous)
    toast.error(errorMessage(error, 'Verändern hat nicht geklappt.'))
  }
}

async function deleteWall() {
  const wall = selectedWall.value
  if (!wall) return
  const index = plan.value.walls.findIndex(candidate => candidate.id === wall.id)
  plan.value.walls.splice(index, 1)
  selected.value = null
  try {
    await $fetch(`/api/walls/${wall.id}`, { method: 'DELETE' })
  }
  catch (error) {
    plan.value.walls.splice(index, 0, wall)
    toast.error(errorMessage(error, 'Löschen hat nicht geklappt.'))
  }
}

async function setEntrance(point: Point) {
  const previous = plan.value.entrance
  plan.value.entrance = point
  try {
    await $fetch(`/api/stores/${storeId}`, { method: 'PATCH', body: { entrance: point } })
  }
  catch (error) {
    plan.value.entrance = previous
    toast.error(errorMessage(error, 'Eingang konnte nicht gesetzt werden.'))
  }
}

async function setCheckout(point: Point) {
  const previous = plan.value.checkout
  plan.value.checkout = point
  try {
    await $fetch(`/api/stores/${storeId}`, { method: 'PATCH', body: { checkout: point } })
  }
  catch (error) {
    plan.value.checkout = previous
    toast.error(errorMessage(error, 'Kasse konnte nicht gesetzt werden.'))
  }
}

async function resizeGrid(payload: { columns: number, rows: number }) {
  const previous = { columns: plan.value.columns, rows: plan.value.rows }
  plan.value.columns = payload.columns
  plan.value.rows = payload.rows
  try {
    const result = await $fetch<{ removedPlacements: number }>(`/api/stores/${storeId}`, { method: 'PATCH', body: payload })
    applyPlacementPrune(result.removedPlacements)
  }
  catch (error) {
    plan.value.columns = previous.columns
    plan.value.rows = previous.rows
    toast.error(errorMessage(error, 'Das Raster konnte nicht geändert werden.'))
  }
}

function selectCategory(categoryId: number) {
  selectedCategoryId.value = categoryId
}

async function tapSection(location: { shelfId: number, side: Side, part: number }) {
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
</script>

<template>
  <div class="mx-auto w-full max-w-4xl space-y-6 px-4 py-8">
    <h1 class="text-title">
      {{ plan.name }}
    </h1>

    <ClientOnly>
      <p v-if="!isDesktop" class="rounded-md border border-line bg-surface-raised px-3 py-2 text-small text-muted-foreground">
        Bearbeiten am größeren Bildschirm.
      </p>
      <FloorPlanToolbar
        v-else
        v-model:tool="tool"
        :columns="plan.columns"
        :rows="plan.rows"
        @resize-grid="resizeGrid"
      />

      <div class="grid gap-6 md:grid-cols-[1fr_280px]">
        <FloorPlanGrid
          :plan="plan"
          :tool="tool"
          :selected="selected"
          :placements="plan.placements"
          :selected-category-id="selectedCategoryId"
          :readonly="!isDesktop"
          @create-shelf="createShelf"
          @move-shelf="moveShelf"
          @resize-shelf="resizeShelf"
          @create-wall="createWall"
          @move-wall="moveWall"
          @resize-wall="resizeWall"
          @select="selected = $event"
          @set-entrance="setEntrance"
          @set-checkout="setCheckout"
          @tap-section="tapSection"
        />
        <ShelfPanel
          v-if="isDesktop && tool === 'select' && selectedShelf"
          :shelf="selectedShelf"
          :plan="plan"
          @rename="renameShelf"
          @set-side-parts="setSideParts"
          @delete="deleteShelf"
        />
        <WallPanel
          v-if="isDesktop && tool === 'select' && selectedWall"
          @delete="deleteWall"
        />
        <CategoryPlacementPanel
          v-if="isDesktop && tool === 'categories'"
          :categories="categoriesData ?? []"
          :placed="placedCategories"
          :selected-category-id="selectedCategoryId"
          @select="selectCategory"
        />
      </div>
    </ClientOnly>

    <PlanCheckList :problems="problems" :unreachable-placements="placementCheckListEntries" />
  </div>
</template>
