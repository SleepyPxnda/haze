<script setup lang="ts">
import type { Unit } from '#shared/utils/quickInput'
import type { Side } from '#shared/utils/floorPlan'
import { planRoute } from '#shared/utils/route'
import type { RouteEntry } from '#shared/utils/route'
import CpAlert from '~/components/cp/CpAlert.vue'
import FloorPlanGrid from '~/components/floor-plan/FloorPlanGrid.vue'
import RouteStopList from '~/components/shopping/RouteStopList.vue'

interface Placement { id: number, categoryId: number, categoryName: string, shelfId: number, side: Side, part: number }
interface Override { id: number, productId: number, productName: string, shelfId: number, side: Side, part: number }
interface PlanState {
  id: number
  name: string
  columns: number
  rows: number
  entrance: { x: number, y: number } | null
  checkout: { x: number, y: number } | null
  shelves: { id: number, name: string, x: number, y: number, width: number, height: number, sides: Partial<Record<Side, number>> }[]
  walls: { id: number, x: number, y: number, width: number, height: number }[]
  placements: Placement[]
  overrides: Override[]
}
interface ListItemRow {
  id: number
  productId: number
  productName: string
  categoryId: number | null
  categoryName: string | null
  quantity: number
  unit: Unit | null
  checked: boolean
  createdAt: string
  checkedAt: string | null
}

const route = useRoute()
const storeId = Number(route.params.storeId)

const { data: plan } = await useFetch<PlanState>(`/api/stores/${storeId}`)
if (!plan.value) {
  throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
}

const { data: items } = await useFetch<ListItemRow[]>('/api/list-items', { default: () => [] })

const openEntries = computed<RouteEntry[]>(() =>
  (items.value ?? [])
    .filter(item => !item.checked)
    .map(item => ({ id: item.productId, categoryId: item.categoryId, productName: item.productName, quantity: item.quantity, unit: item.unit })))

const planData = computed(() => plan.value!)

const shoppingRoute = computed(() => planRoute(planData.value, openEntries.value, planData.value.placements, planData.value.overrides))

const stopRows = computed(() => shoppingRoute.value.stops.map((stop, index) => ({
  number: index + 1,
  label: stop.section.label,
  entries: stop.entries,
})))

const stopMarkers = computed(() => shoppingRoute.value.stops.map((stop, index) => ({
  shelfId: stop.section.shelfId,
  side: stop.section.side,
  part: stop.section.part,
  number: index + 1,
})))
</script>

<template>
  <div class="mx-auto w-full max-w-2xl space-y-6 px-4 py-6">
    <h1 class="text-title">
      {{ planData.name }}
    </h1>

    <CpAlert v-if="shoppingRoute.problem?.type === 'no-entries'" state="info" title="Nichts mehr auf der Liste." />

    <CpAlert v-else-if="shoppingRoute.problem?.type === 'plan-incomplete'" state="warning" :title="`Der Lageplan ist noch nicht fertig: ${shoppingRoute.problem.reason}`">
      <NuxtLink :to="`/stores/${storeId}/plan`" class="underline">
        Zum Lageplan
      </NuxtLink>
    </CpAlert>

    <template v-else>
      <FloorPlanGrid
        :plan="planData"
        tool="select"
        :selected="null"
        :readonly="true"
        :route-path="shoppingRoute.path"
        :stop-markers="stopMarkers"
      />
      <RouteStopList :stops="stopRows" :unknown="shoppingRoute.unknown" />
    </template>
  </div>
</template>
