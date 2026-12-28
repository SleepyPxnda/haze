<script setup lang="ts">
import type { Unit } from '#shared/utils/quickInput'
import type { Side } from '#shared/utils/floorPlan'
import { useDocumentVisibility, useIntervalFn, useWakeLock } from '@vueuse/core'
import { X } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { isAvailable } from '#shared/utils/availability'
import { findSection } from '#shared/utils/floorPlan'
import { markAsked, shouldAskForLocation } from '#shared/utils/learnLocation'
import { locateProduct } from '#shared/utils/location'
import { productCountByShelf } from '#shared/utils/planLabels'
import { moveEntryToSection, newOpenEntries, planRoute, routeProgress, splitPathAtStop } from '#shared/utils/route'
import { assignShelfColors } from '#shared/utils/shelfColors'
import type { ShelfColor } from '#shared/utils/shelfColors'
import type { Route, RouteEntry } from '#shared/utils/route'
import CpAlert from '~/components/cp/CpAlert.vue'
import ZoomablePlan from '~/components/floor-plan/ZoomablePlan.vue'
import LearnLocationDialog from '~/components/shopping/LearnLocationDialog.vue'
import RouteNoticeBar from '~/components/shopping/RouteNoticeBar.vue'
import RouteStopList from '~/components/shopping/RouteStopList.vue'
import { Button } from '~/components/ui/button'
import { useIsOnline } from '~/composables/useIsOnline'
import { useSyncQueue } from '~/composables/useSyncQueue'

interface Place { id: number, productId: number, productName: string, shelfId: number, side: Side, part: number }
interface PlanState {
  id: number
  name: string
  columns: number
  rows: number
  entrance: { x: number, y: number } | null
  checkout: { x: number, y: number } | null
  shelves: { id: number, name: string, x: number, y: number, width: number, height: number, sides: Partial<Record<Side, number>> }[]
  walls: { id: number, x: number, y: number, width: number, height: number }[]
  places: Place[]
}
interface ListItemRow {
  id: number
  productId: number
  productName: string
  icon?: string | null
  quantity: number
  unit: Unit | null
  checked: boolean
  createdAt: string
  checkedAt: string | null
  skippedToday: boolean
}
interface ShoppingListOption { id: number, name: string, lastStoreId: number | null, openCount: number }
interface ProductOption { id: number, unavailableStoreIds: number[] }
interface StoreOption { id: number, name: string }

const currentListIdKey = 'haze.currentListId'

const route = useRoute()
const storeId = Number(route.params.storeId)

const { data: plan } = await useFetch<PlanState>(`/api/stores/${storeId}`)
if (!plan.value) {
  throw createError({ statusCode: 404, statusMessage: 'Laden nicht gefunden.' })
}

useHead({ title: 'Route' })

const { data: lists } = await useFetch<ShoppingListOption[]>('/api/lists', { default: () => [] })
const { data: productsData } = await useFetch<ProductOption[]>('/api/products', { default: () => [] })
const { data: storesData } = await useFetch<StoreOption[]>('/api/stores', { default: () => [] })

function parseQueryListId(): number | null {
  const raw = route.query.list
  if (typeof raw !== 'string') return null
  const parsed = Number(raw)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null
}

function rememberedListId(): number | null {
  const saved = localStorage.getItem(currentListIdKey)
  if (saved === null) return null
  const savedId = Number(saved)
  return (lists.value ?? []).some(entry => entry.id === savedId) ? savedId : null
}

const queryListId = parseQueryListId()
const listNotFound = queryListId !== null && !(lists.value ?? []).some(entry => entry.id === queryListId)
const listId = ref<number | null>(listNotFound ? null : (queryListId ?? (lists.value ?? [])[0]?.id ?? null))

const currentListName = computed(() => (lists.value ?? []).find(entry => entry.id === listId.value)?.name ?? null)

const { data: initialItems } = await useFetch<ListItemRow[]>('/api/list-items', {
  query: { list: listId.value },
  immediate: listId.value !== null,
  default: () => [],
})

const planData = computed(() => plan.value!)
const items = ref<ListItemRow[]>(initialItems.value ?? [])
const fixedRoute = ref<Route | null>(null)
const isOnline = useIsOnline()
const { enqueue, withPendingChanges, syncedAt } = useSyncQueue()

interface LearningState { productId: number, productName: string, previousSectionLabel: string | null }
const learning = ref<LearningState | null>(null)
const chosenSection = ref<{ shelfId: number, side: Side, part: number } | null>(null)
const savingLocation = ref(false)
const askedProductIds = ref<Set<number>>(new Set())

function productAvailability(productId: number): ProductOption {
  return (productsData.value ?? []).find(item => item.id === productId) ?? { id: productId, unavailableStoreIds: [] }
}

function openEntriesFrom(rows: ListItemRow[]): RouteEntry[] {
  return rows
    .filter(item => !item.checked && !item.skippedToday)
    .filter(item => isAvailable(productAvailability(item.productId), storeId))
    .map(item => ({ id: item.productId, productName: item.productName, quantity: item.quantity, unit: item.unit }))
}

function availabilityNote(productId: number): string {
  const otherStoreNames = (storesData.value ?? [])
    .filter(store => store.id !== storeId && isAvailable(productAvailability(productId), store.id))
    .map(store => store.name)
  return otherStoreNames.length > 0 ? `gibt es bei ${otherStoreNames.join(', ')}` : 'in keinem Laden'
}

function computeRoute(): Route {
  return planRoute(planData.value, openEntriesFrom(items.value), planData.value.places)
}

function recomputeRoute() {
  fixedRoute.value = computeRoute()
}

recomputeRoute()

const checkedProductIds = computed(() => {
  const present = new Set(items.value.map(item => item.productId))
  const ids = new Set<number>()
  for (const item of items.value) {
    if (item.checked || item.skippedToday) ids.add(item.productId)
  }
  for (const entryId of routeEntryIds.value) {
    if (!present.has(entryId)) ids.add(entryId)
  }
  return ids
})

const skippedProductIds = computed(() => new Set(items.value.filter(item => item.skippedToday).map(item => item.productId)))

const openProductCounts = computed(() => productCountByShelf(planData.value.places, new Set(openEntriesFrom(items.value).map(entry => entry.id))))

const progress = computed(() => fixedRoute.value ? routeProgress(fixedRoute.value, checkedProductIds.value, skippedProductIds.value) : null)

const routeEntryIds = computed(() => {
  const ids = new Set<number>()
  for (const stop of fixedRoute.value?.stops ?? []) {
    for (const entry of stop.entries) ids.add(entry.id)
  }
  for (const entry of fixedRoute.value?.unknown ?? []) ids.add(entry.id)
  for (const row of unavailableHereRows.value) ids.add(row.productId)
  return ids
})

const unavailableHereRows = computed(() => items.value
  .filter(item => !item.checked && !item.skippedToday)
  .filter(item => !isAvailable(productAvailability(item.productId), storeId))
  .map(item => ({ id: item.id, productId: item.productId, productName: item.productName, icon: item.icon, shelfColor: null, quantity: item.quantity, unit: item.unit, checked: item.checked, skippedToday: item.skippedToday, availabilityNote: availabilityNote(item.productId) })))

const newEntries = computed(() => newOpenEntries(routeEntryIds.value, items.value.map(item => ({ productId: item.productId, checked: item.checked || item.skippedToday }))))

const dismissedNewEntriesCount = ref<number | null>(null)

const showNewEntriesBar = computed(() => newEntries.value.length > 0 && newEntries.value.length !== dismissedNewEntriesCount.value && fixedRoute.value?.problem?.type !== 'plan-incomplete')
const showFinishedBar = computed(() => (progress.value?.finished ?? false) && !showNewEntriesBar.value)

watch(() => newEntries.value.length, (count) => {
  if (count !== dismissedNewEntriesCount.value) dismissedNewEntriesCount.value = null
})

function dismissNewEntriesBar() {
  dismissedNewEntriesCount.value = newEntries.value.length
}

function itemByProductId(productId: number): ListItemRow | undefined {
  return items.value.find(item => item.productId === productId)
}

const shelfColorById = computed(() => assignShelfColors(planData.value.shelves))

function shelfColorOf(shelfId: number | undefined): ShelfColor | null {
  return shelfId === undefined ? null : shelfColorById.value.get(shelfId) ?? null
}

function stopEntryRows(entries: RouteEntry[], shelfColor: ShelfColor | null) {
  return entries
    .map(entry => itemByProductId(entry.id))
    .filter((item): item is ListItemRow => item !== undefined)
    .map(item => ({ id: item.id, productId: item.productId, productName: item.productName, icon: item.icon, shelfColor: item.checked ? null : shelfColor, quantity: item.quantity, unit: item.unit, checked: item.checked, skippedToday: item.skippedToday }))
}

const stopRows = computed(() => {
  const stops = fixedRoute.value?.stops ?? []
  const currentProgress = progress.value
  return stops.map((stop, index) => ({
    number: index + 1,
    label: stop.section.label,
    state: currentProgress?.skippedStopIndexes.includes(index)
      ? 'skipped' as const
      : (currentProgress?.doneStopIndexes.includes(index) ? 'done' as const : (currentProgress?.nextStopIndex === index ? 'next' as const : 'open' as const)),
    entries: stopEntryRows(stop.entries, shelfColorOf(stop.section.shelfId)),
  })).filter(stop => stop.entries.length > 0)
})

const unknownRows = computed(() => stopEntryRows(fixedRoute.value?.unknown ?? [], null))

const skippedRows = computed(() => items.value
  .filter(item => item.skippedToday && !routeEntryIds.value.has(item.productId))
  .map(item => ({ id: item.id, productId: item.productId, productName: item.productName, icon: item.icon, shelfColor: item.checked ? null : shelfColorOf(locateProduct(item.productId, planData.value, planData.value.places)?.shelfId), quantity: item.quantity, unit: item.unit, checked: item.checked, skippedToday: item.skippedToday })))

const unknownProductIds = computed(() => new Set((fixedRoute.value?.unknown ?? []).map(entry => entry.id)))

const chosenSectionLabel = computed(() => {
  const section = chosenSection.value
  if (!section) return null
  return findSection(planData.value, section)?.label ?? null
})

function openLearning(productId: number, productName: string, previousSectionLabel: string | null) {
  learning.value = { productId, productName, previousSectionLabel }
  chosenSection.value = null
  askedProductIds.value = markAsked(productId, askedProductIds.value)
}

function relocate(entry: { productId: number, productName: string }) {
  const current = locateProduct(entry.productId, planData.value, planData.value.places)
  openLearning(entry.productId, entry.productName, current?.label ?? null)
}

function tapLearningSection(location: { shelfId: number, side: Side, part: number }) {
  if (!learning.value) return
  const section = findSection(planData.value, location)
  if (!section || section.reachable === false) return
  chosenSection.value = location
}

async function refreshPlanPlaces() {
  const latest = await $fetch<PlanState>(`/api/stores/${storeId}`).catch(() => null)
  if (latest) plan.value = latest
}

async function saveLearning() {
  const current = learning.value
  const section = chosenSection.value
  if (!current || !section) return
  savingLocation.value = true
  try {
    await $fetch(`/api/stores/${storeId}/places`, {
      method: 'PUT',
      body: { productId: current.productId, shelfId: section.shelfId, side: section.side, part: section.part },
    })
  }
  catch (error) {
    toast.error(errorMessage(error, 'Ort konnte nicht gespeichert werden.'))
    return
  }
  finally {
    savingLocation.value = false
  }
  const label = findSection(planData.value, section)?.label ?? ''
  if (learning.value === current) {
    learning.value = null
    chosenSection.value = null
  }
  await refreshPlanPlaces()
  if (fixedRoute.value) {
    fixedRoute.value = moveEntryToSection(fixedRoute.value, planData.value, current.productId, section)
  }
  toast(`Gemerkt: ${current.productName} · ${label}.`)
}

function skipLearning() {
  learning.value = null
  chosenSection.value = null
}

const hasChecked = computed(() => items.value.some(item => item.checked))

const stopMarkers = computed(() => (fixedRoute.value?.stops ?? []).map((stop, index) => ({
  x: stop.arrival.x,
  y: stop.arrival.y,
  number: index + 1,
  state: progress.value?.skippedStopIndexes.includes(index)
    ? 'skipped' as const
    : (progress.value?.doneStopIndexes.includes(index) ? 'done' as const : (progress.value?.nextStopIndex === index ? 'next' as const : 'open' as const)),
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

async function toggleEntry(entryRow: { id: number, productId: number, productName: string, checked: boolean }) {
  const previous = items.value
  const willCheck = !entryRow.checked
  items.value = items.value.map(row => row.id === entryRow.id ? { ...row, checked: willCheck, skippedToday: willCheck ? false : row.skippedToday } : row)
  if (!isOnline.value) {
    if (listId.value !== null) await enqueue(listId.value, { type: 'check', entryId: entryRow.id, checked: willCheck })
    return
  }
  try {
    const updated = await $fetch<ListItemRow>(`/api/list-items/${entryRow.id}`, { method: 'PATCH', body: { checked: willCheck } })
    applyItem(updated)
  }
  catch (error) {
    items.value = previous
    toast.error(errorMessage(error, 'Ändern hat nicht geklappt.'))
    return
  }
  if (willCheck && shouldAskForLocation(entryRow.productId, unknownProductIds.value.has(entryRow.productId), askedProductIds.value) && isOnline.value) {
    openLearning(entryRow.productId, entryRow.productName, null)
  }
}

async function toggleSkip(entryRow: { id: number, skippedToday: boolean }) {
  const previous = items.value
  const willSkip = !entryRow.skippedToday
  items.value = items.value.map(row => row.id === entryRow.id ? { ...row, skippedToday: willSkip } : row)
  if (!isOnline.value) {
    if (listId.value !== null) await enqueue(listId.value, { type: 'skip', entryId: entryRow.id, skipped: willSkip })
    return
  }
  try {
    const updated = await $fetch<ListItemRow>(`/api/list-items/${entryRow.id}`, { method: 'PATCH', body: { skipped: willSkip } })
    applyItem(updated)
  }
  catch (error) {
    items.value = previous
    toast.error(errorMessage(error, 'Ändern hat nicht geklappt.'))
  }
}

async function clearChecked() {
  if (listId.value === null) return
  const previous = items.value
  items.value = items.value.filter(row => !row.checked)
  if (!isOnline.value) {
    await enqueue(listId.value, { type: 'clear-checked', listId: listId.value })
    return
  }
  try {
    await $fetch('/api/list-items/clear-checked', { method: 'POST', body: { listId: listId.value } })
  }
  catch (error) {
    items.value = previous
    toast.error(errorMessage(error, 'Erledigte konnten nicht entfernt werden.'))
  }
}

async function refreshItems() {
  const requestedListId = listId.value
  if (requestedListId === null) return
  const latest = await $fetch<ListItemRow[]>('/api/list-items', { query: { list: requestedListId } }).catch(() => null)
  if (!latest) return
  const withPending = await withPendingChanges(latest, requestedListId)
  if (listId.value === requestedListId) items.value = withPending
}

watch(syncedAt, () => refreshItems())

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

async function switchToRememberedList() {
  if (queryListId !== null) return
  const remembered = rememberedListId()
  if (remembered === null || remembered === listId.value) return
  listId.value = remembered
  await refreshItems()
  recomputeRoute()
}

onMounted(async () => {
  acquireWakeLock()
  if (visibility.value === 'visible') resume()
  if (listId.value !== null) items.value = await withPendingChanges(items.value, listId.value)
  await switchToRememberedList()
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
    <div>
      <h1 class="text-title">
        {{ planData.name }}
      </h1>
      <p v-if="currentListName" class="text-small text-muted-foreground">
        {{ currentListName }}
      </p>
    </div>

    <CpAlert v-if="listNotFound" state="warning" title="Diese Liste gibt es nicht mehr.">
      <NuxtLink to="/" class="underline">
        Zur Liste
      </NuxtLink>
    </CpAlert>

    <template v-else>
      <CpAlert v-if="fixedRoute?.problem?.type === 'no-entries'" state="info" title="Nichts mehr auf der Liste.">
        <NuxtLink to="/" class="underline">
          Zur Liste
        </NuxtLink>
      </CpAlert>

      <CpAlert v-else-if="fixedRoute?.problem?.type === 'plan-incomplete'" state="warning" :title="`Der Lageplan ist noch nicht fertig: ${fixedRoute.problem.reason}`">
        <NuxtLink :to="`/stores/${storeId}/plan`" class="underline">
          Zum Lageplan
        </NuxtLink>
      </CpAlert>

      <template v-else>
        <ZoomablePlan
          :plan="planData"
          :places="planData.places"
          :product-counts="openProductCounts"
          :route-path="activePath"
          :walked-path="walkedPath"
          :stop-markers="stopMarkers"
          :focus="focusPoint"
          :store-name="planData.name"
        />
      </template>

      <RouteStopList v-if="fixedRoute?.problem?.type !== 'plan-incomplete'" :stops="stopRows" :unknown="unknownRows" :skipped="skippedRows" :unavailable-here="unavailableHereRows" :has-checked="hasChecked" :is-online="isOnline" @toggle="toggleEntry" @relocate="relocate" @toggle-skip="toggleSkip" @clear-checked="clearChecked" />
    </template>

    <LearnLocationDialog
      v-if="learning"
      :open="learning !== null"
      :plan="planData"
      :product-name="learning.productName"
      :previous-section-label="learning.previousSectionLabel"
      :chosen-section="chosenSection"
      :chosen-section-label="chosenSectionLabel"
      :saving="savingLocation"
      @update:open="(value) => { if (!value) skipLearning() }"
      @tap-section="tapLearningSection"
      @save="saveLearning"
      @skip="skipLearning"
    />

    <RouteNoticeBar v-if="showNewEntriesBar" state="info" :title="newEntries.length === 1 ? '1 neuer Eintrag – Route neu berechnen' : `${newEntries.length} neue Einträge – Route neu berechnen`">
      <template #actions>
        <Button size="sm" @click="recomputeRoute">
          Route neu berechnen
        </Button>
        <Button variant="ghost" size="icon" class="size-11" aria-label="Hinweis schließen" @click="dismissNewEntriesBar">
          <X class="size-4" />
        </Button>
      </template>
    </RouteNoticeBar>

    <RouteNoticeBar v-else-if="showFinishedBar" state="success" title="Fertig – ab zur Kasse." />
  </div>
</template>
