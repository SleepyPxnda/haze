<script setup lang="ts">
import type { Unit } from '#shared/utils/quickInput'
import { toast } from 'vue-sonner'
import QuickInput from '~/components/shopping/QuickInput.vue'
import ShoppingList from '~/components/shopping/ShoppingList.vue'

interface CategoryOption { id: number, name: string }
interface ProductOption { id: number, name: string, categoryId: number | null }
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

const { data: categories } = await useFetch<CategoryOption[]>('/api/categories', { default: () => [] })
const { data: products, refresh: refreshProducts } = await useFetch<ProductOption[]>('/api/products', { default: () => [] })
const { data: items } = await useFetch<ListItemRow[]>('/api/list-items', { default: () => [] })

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
  list.value = list.value.map(row => row.id === item.id ? { ...row, checked: !row.checked } : row)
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
    <QuickInput :products="products ?? []" :categories="categories ?? []" @added="handleAdded" @product-created="handleProductCreated" />
    <ShoppingList :items="list" @toggle="toggleChecked" @delete="deleteItem" @clear-checked="clearChecked" />
  </div>
</template>
