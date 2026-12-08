<script setup lang="ts">
import type { Unit } from '#shared/utils/quickInput'
import { toast } from 'vue-sonner'
import QuickInput from '~/components/shopping/QuickInput.vue'
import ShoppingList from '~/components/shopping/ShoppingList.vue'
import StoreSelect from '~/components/shopping/StoreSelect.vue'

interface CategoryOption { id: number, name: string }
interface ProductOption { id: number, name: string, categoryId: number | null }
interface StoreOption { id: number, name: string }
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
  skippedToday: boolean
}

const lastStoreIdKey = 'haze.lastStoreId'

const { data: categories } = await useFetch<CategoryOption[]>('/api/categories', { default: () => [] })
const { data: products, refresh: refreshProducts } = await useFetch<ProductOption[]>('/api/products', { default: () => [] })
const { data: items } = await useFetch<ListItemRow[]>('/api/list-items', { default: () => [] })
const { data: stores } = await useFetch<StoreOption[]>('/api/stores', { default: () => [] })

const selectedStoreId = ref<number | null>(null)

onMounted(() => {
  const saved = localStorage.getItem(lastStoreIdKey)
  if (saved === null) return
  const savedId = Number(saved)
  if ((stores.value ?? []).some(store => store.id === savedId)) selectedStoreId.value = savedId
})

function selectStore(storeId: number | null) {
  selectedStoreId.value = storeId
  if (storeId !== null) localStorage.setItem(lastStoreIdKey, String(storeId))
}

function goToRoute() {
  if (selectedStoreId.value === null) return
  navigateTo(`/shop/${selectedStoreId.value}`)
}

const list = ref<ListItemRow[]>(items.value ?? [])
watch(items, (value) => {
  if (value) list.value = value
})

function errorMessage(error: unknown, fallback: string): string {
  const statusMessage = (error as { data?: { statusMessage?: string } })?.data?.statusMessage
  return statusMessage ?? fallback
}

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

async function toggleChecked(item: ListItemRow) {
  const previous = list.value
  list.value = list.value.map(row => row.id === item.id ? { ...row, checked: !row.checked, skippedToday: row.checked ? row.skippedToday : false } : row)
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
  const previous = list.value
  list.value = list.value.filter(row => row.id !== item.id)
  try {
    await $fetch(`/api/list-items/${item.id}`, { method: 'DELETE' })
  }
  catch (error) {
    list.value = previous
    toast.error(errorMessage(error, 'Löschen hat nicht geklappt.'))
  }
}

async function clearChecked() {
  const previous = list.value
  list.value = list.value.filter(row => !row.checked)
  try {
    await $fetch('/api/list-items/clear-checked', { method: 'POST' })
  }
  catch (error) {
    list.value = previous
    toast.error(errorMessage(error, 'Erledigte konnten nicht entfernt werden.'))
  }
}
</script>

<template>
  <div class="mx-auto w-full max-w-2xl space-y-4 px-4 py-6">
    <StoreSelect :stores="stores ?? []" :model-value="selectedStoreId" @update:model-value="selectStore" @route="goToRoute" />
    <QuickInput :products="products ?? []" :categories="categories ?? []" @added="handleAdded" @product-created="handleProductCreated" />
    <ShoppingList :items="list" @toggle="toggleChecked" @delete="deleteItem" @clear-checked="clearChecked" />
  </div>
</template>
