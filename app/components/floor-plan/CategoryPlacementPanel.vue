<script setup lang="ts">
import { Check, CircleAlert } from '@lucide/vue'
import { Button } from '~/components/ui/button'

interface CategoryOption { id: number, name: string }
interface PlacedCategory { categoryId: number, categoryName: string, label: string, unreachable: boolean }

const props = defineProps<{ categories: CategoryOption[], placed: PlacedCategory[], selectedCategoryId: number | null }>()
const emit = defineEmits<{ select: [number] }>()

const placedIds = computed(() => new Set(props.placed.map(item => item.categoryId)))

const unplaced = computed(() =>
  props.categories
    .filter(category => !placedIds.value.has(category.id))
    .sort((first, second) => first.name.localeCompare(second.name, 'de', { sensitivity: 'base' })),
)

const placedSorted = computed(() =>
  [...props.placed].sort((first, second) => first.categoryName.localeCompare(second.categoryName, 'de', { sensitivity: 'base' })),
)

function rowClass(categoryId: number): string {
  return props.selectedCategoryId === categoryId ? 'bg-tool-subtle' : ''
}
</script>

<template>
  <div class="space-y-4 rounded-md border border-line p-4">
    <div class="space-y-1.5">
      <p class="text-small text-muted-foreground">
        Noch nicht platziert ({{ unplaced.length }})
      </p>
      <div v-if="unplaced.length > 0" class="space-y-1">
        <Button
          v-for="category in unplaced"
          :key="category.id"
          type="button"
          variant="ghost"
          size="sm"
          class="w-full justify-start"
          :class="rowClass(category.id)"
          @click="emit('select', category.id)"
        >
          {{ category.name }}
        </Button>
      </div>
    </div>

    <div v-if="placedSorted.length > 0" class="space-y-1.5">
      <p class="text-small text-muted-foreground">
        Platziert
      </p>
      <div class="space-y-1">
        <Button
          v-for="item in placedSorted"
          :key="item.categoryId"
          type="button"
          variant="ghost"
          size="sm"
          class="w-full justify-between gap-2"
          :class="rowClass(item.categoryId)"
          @click="emit('select', item.categoryId)"
        >
          <span class="flex min-w-0 items-center gap-2">
            <Check class="size-4 shrink-0 text-success" />
            <span class="truncate">{{ item.categoryName }}</span>
          </span>
          <span class="flex shrink-0 items-center gap-1.5 text-small text-muted-foreground">
            <CircleAlert v-if="item.unreachable" class="size-4 shrink-0" />
            {{ item.label }}
          </span>
        </Button>
      </div>
    </div>
  </div>
</template>
