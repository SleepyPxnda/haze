<script setup lang="ts">
import { Check, CircleAlert, X } from '@lucide/vue'
import { Button } from '~/components/ui/button'

interface CategoryOption { id: number, name: string }
interface PlacedCategory { categoryId: number, categoryName: string, label: string, unreachable: boolean }

const props = defineProps<{ categories: CategoryOption[], placed: PlacedCategory[], selectedCategoryId: number | null }>()
const emit = defineEmits<{ select: [number], remove: [number] }>()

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
        <div
          v-for="item in placedSorted"
          :key="item.categoryId"
          class="flex items-center gap-1"
        >
          <Button
            type="button"
            variant="ghost"
            size="sm"
            class="h-auto min-w-0 flex-1 flex-col items-start gap-0.5 py-1.5"
            :class="rowClass(item.categoryId)"
            @click="emit('select', item.categoryId)"
          >
            <span class="flex w-full min-w-0 items-center gap-2">
              <Check class="size-4 shrink-0 text-success" />
              <span class="truncate">{{ item.categoryName }}</span>
            </span>
            <span class="flex w-full min-w-0 flex-wrap items-center gap-x-1.5 pl-6 text-left text-small whitespace-normal text-muted-foreground">
              <template v-if="item.unreachable">
                <CircleAlert class="size-4 shrink-0" />
                <span>nicht erreichbar ·</span>
              </template>
              <span>{{ item.label }}</span>
            </span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            class="size-8 shrink-0"
            :aria-label="`${item.categoryName} entfernen`"
            @click="emit('remove', item.categoryId)"
          >
            <X class="size-4" />
          </Button>
        </div>
      </div>
    </div>
  </div>
</template>
