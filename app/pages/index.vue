<script setup lang="ts">
import type { Unit } from '#shared/utils/quickInput'
import { toast } from 'vue-sonner'
import { alternativeStores, isAvailable, isUnavailableEverywhere } from '#shared/utils/availability'
import { localDate } from '#shared/utils/listItem'
import { findSection, sectionKey } from '#shared/utils/floorPlan'
import type { Side } from '#shared/utils/floorPlan'
import { walkingOrder } from '#shared/utils/route'
import { assignShelfColors } from '#shared/utils/shelfColors'
import type { ShelfColor } from '#shared/utils/shelfColors'
import { applySyncAction } from '#shared/utils/syncQueue'
import ListSwitcher from '~/components/shopping/ListSwitcher.vue'
import QuickInput from '~/components/shopping/QuickInput.vue'
import ShoppingList from '~/components/shopping/ShoppingList.vue'
import StoreSelect from '~/components/shopping/StoreSelect.vue'
import StoreSetupGuide from '~/components/StoreSetupGuide.vue'
import { useIsOnline } from '~/composables/useIsOnline'
import { useSyncQueue } from '~/composables/useSyncQueue'

interface ProductOption { id: number, name: string, icon?: string | null, unavailableStoreIds: number[], placedStoreCount: number }
interface StoreOption { id: number, name: string, hasPlan: boolean, readiness: { ready: boolean, reason: string | null } }
interface ShoppingListOption { id: number, name: string, lastStoreId: number | null, openCount: number }
interface Place { id: number, productId: number, productName: string, shelfId: number, side: Side, part: number }
interface StorePlan {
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

const currentListIdKey = 'haze.currentListId'
const lastStoreIdKey = 'haze.lastStoreId'
const quickInputRef = useTemplateRef('quickInputRef')

useHead({ title: 'Liste' })

const { data: products, refresh: refreshProducts } = await useFetch<ProductOption[]>('/api/products', { default: () => [] })
const { data: lists, refresh: refreshLists } = await useFetch<ShoppingListOption[]>('/api/lists', { default: () => [] })
const { data: stores } = await useFetch<StoreOption[]>('/api/stores', { default: () => [] })

const selectedStoreId = ref<number | null>(null)
const currentListId = ref<number | null>(null)
const list = ref<ListItemRow[]>([])
const loadedListId = ref<number | null>(null)
const isOnline = useIsOnline()
const { enqueue, withPendingChanges, syncedAt } = useSyncQueue()

const selectedStorePlan = ref<StorePlan | null>(null)

async function loadSelectedStorePlan() {
  if (selectedStoreId.value === null) {
    selectedStorePlan.value = null
    return
  }
  selectedStorePlan.value = await $fetch<StorePlan>(`/api/stores/${selectedStoreId.value}`).catch(() => null)
}

watch(selectedStoreId, loadSelectedStorePlan, { immediate: true })

const listOptions = computed(() => (lists.value ?? []).map(entry => entry.id === loadedListId.value
  ? { ...entry, openCount: list.value.filter(row => !row.checked).length }
  : entry))

function firstListId(): number | null {
  return (lists.value ?? [])[0]?.id ?? null
}

function ensureValidCurrentList() {
  const available = lists.value ?? []
  if (currentListId.value !== null && available.some(entry => entry.id === currentListId.value)) return
  currentListId.value = firstListId()
}

async function fetchItems(listId: number) {
  const rows = await $fetch<ListItemRow[]>('/api/list-items', { query: { list: listId } }).catch(() => [])
  const withPending = await withPendingChanges(rows, listId)
  if (currentListId.value !== listId) return
  list.value = withPending
  loadedListId.value = listId
}

watch(syncedAt, () => {
  if (currentListId.value !== null) fetchItems(currentListId.value)
})

onMounted(() => {
  const savedStoreId = localStorage.getItem(lastStoreIdKey)
  if (savedStoreId !== null) {
    const savedId = Number(savedStoreId)
    if ((stores.value ?? []).some(store => store.id === savedId)) selectedStoreId.value = savedId
  }
  const savedListId = localStorage.getItem(currentListIdKey)
  if (savedListId !== null) currentListId.value = Number(savedListId)
  ensureValidCurrentList()
})

watch(currentListId, async (value) => {
  if (value === null) return
  localStorage.setItem(currentListIdKey, String(value))
  const currentList = (lists.value ?? []).find(entry => entry.id === value)
  if (currentList?.lastStoreId) selectedStoreId.value = currentList.lastStoreId
  await fetchItems(value)
})

async function handleListsChanged() {
  await refreshLists()
  ensureValidCurrentList()
}

function selectStore(storeId: number | null) {
  selectedStoreId.value = storeId
  if (storeId !== null) localStorage.setItem(lastStoreIdKey, String(storeId))
}

async function goToRoute() {
  if (selectedStoreId.value === null || currentListId.value === null) return
  await $fetch(`/api/lists/${currentListId.value}`, { method: 'PATCH', body: { lastStoreId: selectedStoreId.value } }).catch(() => null)
  navigateTo(`/shop/${selectedStoreId.value}?list=${currentListId.value}`)
}

function errorMessage(error: unknown, fallback: string): string {
  const statusMessage = (error as { data?: { statusMessage?: string } })?.data?.statusMessage
  return statusMessage ?? fallback
}

const currentListName = computed(() => (lists.value ?? []).find(entry => entry.id === currentListId.value)?.name ?? 'Einkaufsliste')

function productById(productId: number): ProductOption {
  return (products.value ?? []).find(item => item.id === productId) ?? { id: productId, name: '', unavailableStoreIds: [], placedStoreCount: 0 }
}

const walkingOrderMap = computed(() => {
  const plan = selectedStorePlan.value
  if (!plan) return null
  return walkingOrder(plan, plan.places)
})

const shelfColorById = computed(() => assignShelfColors(selectedStorePlan.value?.shelves ?? []))

interface ShelfHint { shelfLabel: string | null, shelfColor: ShelfColor | null }

const noShelf: ShelfHint = { shelfLabel: null, shelfColor: null }

function shelfHintFor(productId: number): ShelfHint {
  const plan = selectedStorePlan.value
  if (!plan) return noShelf
  const place = plan.places.find(item => item.productId === productId)
  const section = place ? findSection(plan, place) : null
  if (!section) return noShelf
  return { shelfLabel: section.shelfName, shelfColor: shelfColorById.value.get(section.shelfId) ?? null }
}

function orderKeyFor(productId: number): number {
  const plan = selectedStorePlan.value
  const order = walkingOrderMap.value
  if (!plan || !order) return Number.POSITIVE_INFINITY
  const place = plan.places.find(item => item.productId === productId)
  if (!place) return Number.POSITIVE_INFINITY
  const section = findSection(plan, place)
  if (!section) return Number.POSITIVE_INFINITY
  return order.get(sectionKey(section)) ?? Number.POSITIVE_INFINITY
}

const augmentedList = computed(() => {
  const ordered = selectedStoreId.value === null
    ? list.value
    : [...list.value].sort((first, second) => orderKeyFor(first.productId) - orderKeyFor(second.productId))

  return ordered.map((item) => {
    if (item.checked || selectedStoreId.value === null) return { ...item, unavailableLabel: null, ...noShelf }
    const itemProduct = productById(item.productId)
    if (isAvailable(itemProduct, selectedStoreId.value)) return { ...item, unavailableLabel: null, ...shelfHintFor(item.productId) }
    if (isUnavailableEverywhere(itemProduct, stores.value ?? [])) return { ...item, unavailableLabel: 'in keinem Laden', ...noShelf }
    const storeName = (stores.value ?? []).find(store => store.id === selectedStoreId.value)?.name ?? null
    return { ...item, unavailableLabel: storeName ? `nicht bei ${storeName}` : null, ...noShelf }
  })
})

const noPlaceHeading = computed(() => {
  if (selectedStoreId.value === null) return null
  const storeName = (stores.value ?? []).find(store => store.id === selectedStoreId.value)?.name ?? 'diesem Laden'
  return `Noch ohne Platz in ${storeName}`
})

const storeSelectNote = computed(() => {
  if (selectedStoreId.value === null) return null
  const storeId = selectedStoreId.value
  const unavailableHere = list.value.filter(item => !isAvailable(productById(item.productId), storeId))
  if (unavailableHere.length === 0) return null
  const affected = unavailableHere.filter(item => !item.checked)
  if (affected.length === 0) return ''
  const otherStores = alternativeStores(
    affected.map(item => ({ productId: item.productId })),
    products.value ?? [],
    stores.value ?? [],
    selectedStoreId.value,
  )
  const countText = affected.length === 1 ? '1 Eintrag gibt es hier nicht' : `${affected.length} Einträge gibt es hier nicht`
  if (otherStores.length === 0) return `${countText}.`
  return `${countText} – dafür: ${otherStores.map(store => store.name).join(', ')}`
})

function applyItem(created: ListItemRow) {
  const existingIndex = list.value.findIndex(item => item.id === created.id)
  if (existingIndex === -1) {
    list.value = [...list.value, created]
    return
  }
  list.value = list.value.map((item, index) => index === existingIndex ? created : item)
}

async function handleAdded(created: ListItemRow) {
  applyItem(created)
}

async function handleProductCreated() {
  await refreshProducts()
}

function focusQuickInput() {
  quickInputRef.value?.focus()
}

async function toggleChecked(item: ListItemRow) {
  const previous = list.value
  list.value = list.value.map(row => row.id === item.id ? { ...row, checked: !row.checked, skippedToday: row.checked ? row.skippedToday : false } : row)
  if (!isOnline.value) {
    if (currentListId.value !== null) await enqueue(currentListId.value, { type: 'check', entryId: item.id, checked: !item.checked })
    return
  }
  try {
    const updated = await $fetch<ListItemRow>(`/api/list-items/${item.id}`, { method: 'PATCH', body: { checked: !item.checked } })
    applyItem(updated)
  }
  catch (error) {
    list.value = previous
    toast.error(errorMessage(error, 'Ändern hat nicht geklappt.'))
  }
}

async function deleteItem(item: ListItemRow) {
  if (currentListId.value === null) return
  const previous = list.value
  const snapshot = { ...item, listId: currentListId.value }
  list.value = list.value.filter(row => row.id !== item.id)
  if (!isOnline.value) {
    await enqueue(currentListId.value, { type: 'delete', entryId: item.id, snapshot: toSyncListItem(item) })
    toast(`${snapshot.productName} gelöscht.`, {
      duration: 5000,
      action: {
        label: 'Rückgängig',
        onClick: () => restoreItem(snapshot),
      },
    })
    return
  }
  try {
    await $fetch(`/api/list-items/${item.id}`, { method: 'DELETE' })
  }
  catch (error) {
    list.value = previous
    toast.error(errorMessage(error, 'Löschen hat nicht geklappt.'))
    return
  }
  toast(`${snapshot.productName} gelöscht.`, {
    duration: 5000,
    action: {
      label: 'Rückgängig',
      onClick: () => restoreItem(snapshot),
    },
  })
}

function toSyncListItem(item: ListItemRow) {
  return { id: item.id, productId: item.productId, productName: item.productName, icon: item.icon ?? null, quantity: item.quantity, unit: item.unit, checked: item.checked, createdAt: item.createdAt, checkedAt: item.checkedAt, skippedToday: item.skippedToday }
}

async function restoreItem(snapshot: ListItemRow & { listId: number }) {
  if (!isOnline.value) {
    list.value = applySyncAction(list.value, { type: 'restore', listId: snapshot.listId, snapshot: toSyncListItem(snapshot) })
    await enqueue(snapshot.listId, { type: 'restore', listId: snapshot.listId, snapshot: toSyncListItem(snapshot) })
    return
  }
  try {
    const restored = await $fetch<ListItemRow>('/api/list-items/restore', {
      method: 'POST',
      body: {
        listId: snapshot.listId,
        productId: snapshot.productId,
        quantity: snapshot.quantity,
        unit: snapshot.unit,
        checked: snapshot.checked,
        checkedAt: snapshot.checkedAt,
        skippedOn: snapshot.skippedToday ? localDate(new Date()) : null,
        createdAt: snapshot.createdAt,
      },
    })
    if (currentListId.value === snapshot.listId) insertInPlace(restored)
  }
  catch (error) {
    toast.error(errorMessage(error, 'Wiederherstellen hat nicht geklappt.'))
  }
}

function insertInPlace(restored: ListItemRow) {
  const rows = list.value.filter(row => row.id !== restored.id)
  const laterIndex = rows.findIndex(row => row.createdAt > restored.createdAt)
  list.value = laterIndex === -1 ? [...rows, restored] : [...rows.slice(0, laterIndex), restored, ...rows.slice(laterIndex)]
}

async function clearChecked() {
  if (currentListId.value === null) return
  const previous = list.value
  list.value = list.value.filter(row => !row.checked)
  if (!isOnline.value) {
    await enqueue(currentListId.value, { type: 'clear-checked', listId: currentListId.value })
    return
  }
  try {
    await $fetch('/api/list-items/clear-checked', { method: 'POST', body: { listId: currentListId.value } })
  }
  catch (error) {
    list.value = previous
    toast.error(errorMessage(error, 'Erledigte konnten nicht entfernt werden.'))
  }
}

async function handleAddedOffline(entry: { productId: number, productName: string, icon: string | null, quantity: number, unit: Unit | null }) {
  if (currentListId.value === null) return
  const tempId = -Date.now()
  const action = { type: 'quick-add' as const, listId: currentListId.value, tempId, productId: entry.productId, productName: entry.productName, icon: entry.icon, quantity: entry.quantity, unit: entry.unit }
  list.value = applySyncAction(list.value, action)
  await enqueue(currentListId.value, action)
}
</script>

<template>
  <div class="mx-auto w-full max-w-2xl space-y-4 px-4 py-6">
    <h1 class="sr-only">
      {{ currentListName }}
    </h1>
    <StoreSetupGuide :stores="stores ?? []" />
    <ListSwitcher v-model="currentListId" :lists="listOptions" :entry-count="list.length" @changed="handleListsChanged" />
    <StoreSelect :stores="stores ?? []" :model-value="selectedStoreId" :note="storeSelectNote" @update:model-value="selectStore" @route="goToRoute" />
    <QuickInput v-if="currentListId !== null" ref="quickInputRef" :list-id="currentListId" :products="products ?? []" @added="handleAdded" @added-offline="handleAddedOffline" @product-created="handleProductCreated" />
    <ShoppingList :items="augmentedList" :no-place-heading="noPlaceHeading" @toggle="toggleChecked" @delete="deleteItem" @clear-checked="clearChecked" @focus-input="focusQuickInput" />
  </div>
</template>
