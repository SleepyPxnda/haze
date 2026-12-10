<script setup lang="ts">
import type { Unit } from '#shared/utils/quickInput'
import ListItemRow from '~/components/shopping/ListItemRow.vue'
import { Button } from '~/components/ui/button'

interface ListItemRowData {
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
  unavailableLabel: string | null
}

interface CategoryGroup {
  key: string
  name: string
  entries: ListItemRowData[]
}

const props = defineProps<{ items: ListItemRowData[] }>()
const emit = defineEmits<{ toggle: [ListItemRowData], delete: [ListItemRowData], 'clear-checked': [], 'focus-input': [] }>()

const uncheckedItems = computed(() => props.items.filter(item => !item.checked))
const checkedItems = computed(() => props.items.filter(item => item.checked))

const groups = computed<CategoryGroup[]>(() => {
  const names = new Map<string, string>()
  for (const item of uncheckedItems.value) {
    const key = item.categoryId === null ? 'none' : String(item.categoryId)
    if (!names.has(key)) names.set(key, item.categoryId === null ? 'Ohne Kategorie' : (item.categoryName ?? 'Ohne Kategorie'))
  }
  const sortedKeys = [...names.keys()].sort((first, second) => {
    if (first === 'none') return 1
    if (second === 'none') return -1
    return names.get(first)!.localeCompare(names.get(second)!, 'de', { sensitivity: 'base' })
  })
  return sortedKeys.map(key => ({
    key,
    name: names.get(key)!,
    entries: uncheckedItems.value.filter(item => (item.categoryId === null ? 'none' : String(item.categoryId)) === key),
  }))
})
</script>

<template>
  <div v-if="props.items.length === 0" class="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-12 text-center">
    <p class="text-body text-muted-foreground">
      Klare Sicht – die Liste ist leer.
    </p>
    <button type="button" class="min-h-11 px-2 text-small text-muted-foreground underline-offset-4 hover:underline" @click="emit('focus-input')">
      Tippe oben z. B. „2 Milch“ ein.
    </button>
  </div>
  <div v-else class="space-y-6">
    <div v-for="group in groups" :key="group.key" class="space-y-1">
      <p class="px-2 text-small text-muted-foreground">
        {{ group.name }}
      </p>
      <ul class="divide-y rounded-md border">
        <ListItemRow
          v-for="item in group.entries"
          :key="item.id"
          :item="item"
          @toggle="emit('toggle', item)"
          @delete="emit('delete', item)"
        />
      </ul>
    </div>

    <div v-if="checkedItems.length > 0" class="space-y-1">
      <div class="flex items-center justify-between px-2">
        <p class="text-small text-muted-foreground">
          Erledigt
        </p>
        <Button variant="ghost" size="sm" @click="emit('clear-checked')">
          Erledigte entfernen
        </Button>
      </div>
      <ul class="divide-y rounded-md border">
        <ListItemRow
          v-for="item in checkedItems"
          :key="item.id"
          :item="item"
          @toggle="emit('toggle', item)"
          @delete="emit('delete', item)"
        />
      </ul>
    </div>
  </div>
</template>
