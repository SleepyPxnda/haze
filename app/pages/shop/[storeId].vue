<script setup lang="ts">
import type { Unit } from '#shared/utils/quickInput'
import type { Side } from '#shared/utils/floorPlan'
import { useDocumentVisibility, useIntervalFn, useWakeLock } from '@vueuse/core'
import { toast } from 'vue-sonner'
import { newOpenEntries, planRoute, routeProgress, splitPathAtStop } from '#shared/utils/route'
import type { Route, RouteEntry } from '#shared/utils/route'
import CpAlert from '~/components/cp/CpAlert.vue'
import ZoomablePlan from '~/components/floor-plan/ZoomablePlan.vue'
import RouteStopList from '~/components/shopping/RouteStopList.vue'
import { Button } from '~/components/ui/button'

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

const { data: initialItems } = await useFetch<ListItemRow[]>('/api/list-items', { default: () => [] })

const planData = computed(() => plan.value!)
const items = ref<ListItemRow[]>(initialItems.value ?? [])
const fixedRoute = ref<Route | null>(null)

function openEntriesFrom(rows: ListItemRow[]): RouteEntry[] {
  return rows
    .filter(item => !item.checked)
    .map(item => ({ id: item.productId, categoryId: item.categoryId, productName: item.productName, quantity: item.quantity, unit: item.unit }))
}

function computeRoute(): Route {
  return planRoute(planData.value, openEntriesFrom(items.value), planData.value.placements, planData.value.overrides)
}

function recomputeRoute() {
  fixedRoute.value = computeRoute()
}

recomputeRoute()

const checkedProductIds = computed(() => {
  const present = new Set(items.value.map(item => item.productId))
  const ids = new Set<number>()
  for (const item of items.value) {
    if (item.checked) ids.add(item.productId)
  }
  for (const entryId of routeEntryIds.value) {
    if (!present.has(entryId)) ids.add(entryId)
  }
  return ids
})

const progress = computed(() => fixedRoute.value ? routeProgress(fixedRoute.value, checkedProductIds.value) : null)

const routeEntryIds = computed(() => {
  const ids = new Set<number>()
  for (const stop of fixedRoute.value?.stops ?? []) {
    for (const entry of stop.entries) ids.add(entry.id)
  }
  for (const entry of fixedRoute.value?.unknown ?? []) ids.add(entry.id)
  return ids
})

const newEntries = computed(() => newOpenEntries(routeEntryIds.value, items.value.map(item => ({ productId: item.productId, checked: item.checked }))))

function itemByProductId(productId: number): ListItemRow | undefined {
  return items.value.find(item => item.productId === productId)
}

function stopEntryRows(entries: RouteEntry[]) {
  return entries
    .map(entry => itemByProductId(entry.id))
    .filter((item): item is ListItemRow => item !== undefined)
    .map(item => ({ id: item.id, productId: item.productId, productName: item.productName, quantity: item.quantity, unit: item.unit, checked: item.checked }))
}

const stopRows = computed(() => {
  const stops = fixedRoute.value?.stops ?? []
  const currentProgress = progress.value
  return stops.map((stop, index) => ({
    number: index + 1,
    label: stop.section.label,
    state: currentProgress?.doneStopIndexes.includes(index) ? 'done' as const : (currentProgress?.nextStopIndex === index ? 'next' as const : 'open' as const),
    entries: stopEntryRows(stop.entries),
  })).filter(stop => stop.entries.length > 0)
})

const unknownRows = computed(() => stopEntryRows(fixedRoute.value?.unknown ?? []))

const hasChecked = computed(() => items.value.some(item => item.checked))

const stopMarkers = computed(() => (fixedRoute.value?.stops ?? []).map((stop, index) => ({
  x: stop.arrival.x,
  y: stop.arrival.y,
  number: index + 1,
  state: progress.value?.doneStopIndexes.includes(index) ? 'done' as const : (progress.value?.nextStopIndex === index ? 'next' as const : 'open' as const),
})))

const splitPaths = computed(() => {
  const currentRoute = fixedRoute.value
  const currentProgress = progress.value
  if (!currentRoute || !currentProgress) return null
  if (currentProgress.nextStopIndex !== null) return splitPathAtStop(currentRoute, currentProgress.nextStopIndex)
  if (currentProgress.finished && currentRoute.stops.length > 0) return splitPathAtStop(currentRoute, currentRoute.stops.length)
  return null
})

const activePath = computed(() => splitPaths.value?.ahead ?? fixedRoute.value?.path ?? [])
const walkedPath = computed(() => splitPaths.value?.walked ?? [])

const focusPoint = computed(() => {
  const currentProgress = progress.value
  if (!currentProgress || !fixedRoute.value) return null
  if (currentProgress.nextStopIndex !== null) {
    return fixedRoute.value.stops[currentProgress.nextStopIndex]?.arrival ?? null
  }
  if (currentProgress.finished) return planData.value.checkout
  return null
})

function scrollToNextStop() {
  document.getElementById('route-next-stop')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

watch(() => progress.value?.nextStopIndex, async (value) => {
  if (value === null || value === undefined) return
  await nextTick()
  scrollToNextStop()
})

function errorMessage(error: unknown, fallback: string): string {
  const statusMessage = (error as { data?: { statusMessage?: string } })?.data?.statusMessage
  return statusMessage ?? fallback
}

function applyItem(updated: ListItemRow) {
  const existingIndex = items.value.findIndex(item => item.id === updated.id)
  if (existingIndex === -1) {
    items.value = [...items.value, updated]
    return
  }
  items.value = items.value.map((item, index) => index === existingIndex ? updated : item)
}

async function toggleEntry(entryRow: { id: number, checked: boolean }) {
  const previous = items.value
  items.value = items.value.map(row => row.id === entryRow.id ? { ...row, checked: !row.checked } : row)
  try {
    const updated = await $fetch<ListItemRow>(`/api/list-items/${entryRow.id}`, { method: 'PATCH', body: { checked: !entryRow.checked } })
    applyItem(updated)
  }
  catch (error) {
    items.value = previous
    toast.error(errorMessage(error, 'Ändern hat nicht geklappt.'))
  }
}

async function clearChecked() {
  const previous = items.value
  items.value = items.value.filter(row => !row.checked)
  try {
    await $fetch('/api/list-items/clear-checked', { method: 'POST' })
  }
  catch (error) {
    items.value = previous
    toast.error(errorMessage(error, 'Erledigte konnten nicht entfernt werden.'))
  }
}

async function refreshItems() {
  const latest = await $fetch<ListItemRow[]>('/api/list-items').catch(() => null)
  if (latest) items.value = latest
}

const visibility = useDocumentVisibility()
const { pause, resume } = useIntervalFn(refreshItems, 30000, { immediate: false })
const { isSupported: wakeLockSupported, request: requestWakeLock, release: releaseWakeLock } = useWakeLock()

async function acquireWakeLock() {
  if (!wakeLockSupported.value) return
  await requestWakeLock('screen').catch(() => null)
}

watch(visibility, (value) => {
  if (value === 'visible') {
    refreshItems()
    resume()
  }
  else {
    pause()
  }
})

onMounted(() => {
  acquireWakeLock()
  if (visibility.value === 'visible') resume()
  const nextStopIndex = progress.value?.nextStopIndex
  if (nextStopIndex !== null && nextStopIndex !== undefined && nextStopIndex > 0) scrollToNextStop()
})

onBeforeUnmount(() => {
  pause()
  releaseWakeLock()
})
</script>

<template>
  <div class="mx-auto w-full max-w-2xl space-y-6 px-4 py-6">
    <h1 class="text-title">
      {{ planData.name }}
    </h1>

    <CpAlert v-if="newEntries.length > 0 && fixedRoute?.problem?.type !== 'plan-incomplete'" state="info" :title="newEntries.length === 1 ? '1 neuer Eintrag – Route neu berechnen' : `${newEntries.length} neue Einträge – Route neu berechnen`">
      <Button size="sm" @click="recomputeRoute">
        Route neu berechnen
      </Button>
    </CpAlert>

    <CpAlert v-if="fixedRoute?.problem?.type === 'no-entries'" state="info" title="Nichts mehr auf der Liste." />

    <CpAlert v-else-if="fixedRoute?.problem?.type === 'plan-incomplete'" state="warning" :title="`Der Lageplan ist noch nicht fertig: ${fixedRoute.problem.reason}`">
      <NuxtLink :to="`/stores/${storeId}/plan`" class="underline">
        Zum Lageplan
      </NuxtLink>
    </CpAlert>

    <template v-else>
      <CpAlert v-if="progress?.finished" state="success" title="Fertig – ab zur Kasse." />

      <ZoomablePlan
        :plan="planData"
        :route-path="activePath"
        :walked-path="walkedPath"
        :stop-markers="stopMarkers"
        :focus="focusPoint"
      />
      <RouteStopList :stops="stopRows" :unknown="unknownRows" :has-checked="hasChecked" @toggle="toggleEntry" @clear-checked="clearChecked" />
    </template>
  </div>
</template>
