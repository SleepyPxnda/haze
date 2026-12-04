<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import { toast } from 'vue-sonner'
import { reachability } from '#shared/utils/floorPlan'
import type { FloorPlan, Point, ShelfRectangle as ShelfRect, Side, WallRectangle as WallRect } from '#shared/utils/floorPlan'
import FloorPlanGrid from '~/components/floor-plan/FloorPlanGrid.vue'
import FloorPlanToolbar from '~/components/floor-plan/FloorPlanToolbar.vue'
import PlanCheckList from '~/components/floor-plan/PlanCheckList.vue'
import ShelfPanel from '~/components/floor-plan/ShelfPanel.vue'
import WallPanel from '~/components/floor-plan/WallPanel.vue'

interface PlanState extends FloorPlan { id: number, name: string }
interface Selection { kind: 'shelf' | 'wall', id: number }

const route = useRoute()
const storeId = Number(route.params.id)

const { data } = await useFetch<PlanState>(`/api/stores/${storeId}`)
if (!data.value) {
  throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
}

const plan = ref<PlanState>(data.value)
const tool = ref<'draw' | 'wall' | 'select' | 'entrance' | 'checkout'>('select')
const selected = ref<Selection | null>(null)

const selectedShelf = computed(() => selected.value?.kind === 'shelf' ? plan.value.shelves.find(shelf => shelf.id === selected.value!.id) ?? null : null)
const selectedWall = computed(() => selected.value?.kind === 'wall' ? plan.value.walls.find(wall => wall.id === selected.value!.id) ?? null : null)
const problems = computed(() => reachability(plan.value))

const isDesktop = useMediaQuery('(min-width: 768px)')

function errorMessage(error: unknown, fallback: string): string {
  const statusMessage = (error as { data?: { statusMessage?: string } })?.data?.statusMessage
  return statusMessage ?? fallback
}

async function createShelf(rectangle: { x: number, y: number, width: number, height: number }) {
  try {
    const created = await $fetch<ShelfRect>('/api/shelves', { method: 'POST', body: { storeId, ...rectangle } })
    plan.value.shelves.push(created)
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
    await $fetch(`/api/shelves/${payload.id}`, { method: 'PATCH', body: { x: payload.x, y: payload.y } })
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
    await $fetch(`/api/shelves/${payload.id}`, { method: 'PATCH', body: { x: payload.x, y: payload.y, width: payload.width, height: payload.height } })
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
    await $fetch(`/api/shelves/${shelf.id}/sides`, { method: 'PUT', body: payload })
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
    await $fetch(`/api/shelves/${shelf.id}`, { method: 'DELETE' })
  }
  catch (error) {
    plan.value.shelves.splice(index, 0, shelf)
    toast.error(errorMessage(error, 'Löschen hat nicht geklappt.'))
  }
}

async function createWall(rectangle: { x: number, y: number, width: number, height: number }) {
  try {
    const created = await $fetch<WallRect>('/api/walls', { method: 'POST', body: { storeId, ...rectangle } })
    plan.value.walls.push(created)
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
    await $fetch(`/api/walls/${payload.id}`, { method: 'PATCH', body: { x: payload.x, y: payload.y } })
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
    await $fetch(`/api/walls/${payload.id}`, { method: 'PATCH', body: { x: payload.x, y: payload.y, width: payload.width, height: payload.height } })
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
    await $fetch(`/api/stores/${storeId}`, { method: 'PATCH', body: payload })
  }
  catch (error) {
    plan.value.columns = previous.columns
    plan.value.rows = previous.rows
    toast.error(errorMessage(error, 'Das Raster konnte nicht geändert werden.'))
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
        />
        <ShelfPanel
          v-if="isDesktop && selectedShelf"
          :shelf="selectedShelf"
          :plan="plan"
          @rename="renameShelf"
          @set-side-parts="setSideParts"
          @delete="deleteShelf"
        />
        <WallPanel
          v-if="isDesktop && selectedWall"
          :wall="selectedWall"
          @delete="deleteWall"
        />
      </div>
    </ClientOnly>

    <PlanCheckList :problems="problems" />
  </div>
</template>
