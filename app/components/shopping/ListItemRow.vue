<script setup lang="ts">
import type { Unit } from '#shared/utils/quickInput'
import { MapPinOff, Trash2 } from '@lucide/vue'
import type { ShelfColor } from '#shared/utils/shelfColors'
import { formatQuantity } from '#shared/utils/quickInput'
import ProductTile from '~/components/products/ProductTile.vue'
import { Button } from '~/components/ui/button'
import { Checkbox } from '~/components/ui/checkbox'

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
  unavailableLabel: string | null
  shelfLabel: string | null
  shelfColor: ShelfColor | null
}

const props = defineProps<{ item: ListItemRow }>()
const emit = defineEmits<{ toggle: [], delete: [] }>()

const quantityLabel = computed(() => formatQuantity(props.item.quantity, props.item.unit))
</script>

<template>
  <li class="flex items-center gap-2 px-2 py-1">
    <label class="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
      <span class="flex size-11 shrink-0 items-center justify-center">
        <Checkbox :model-value="props.item.checked" class="size-5" :aria-label="`${props.item.productName} abhaken`" @update:model-value="emit('toggle')" />
      </span>
      <ProductTile :name="props.item.productName" :icon="props.item.icon" :shelf-color="props.item.shelfColor" />
      <span
        class="min-w-0 flex-1 text-body"
        :class="props.item.checked ? 'text-muted-foreground line-through' : ''"
      >
        <span v-if="quantityLabel" class="font-mono tabular-nums text-muted-foreground">{{ quantityLabel }}</span>
        {{ props.item.productName }}
        <span v-if="props.item.shelfLabel" class="ml-1 whitespace-nowrap text-small" :class="props.item.shelfColor ? `shelf-color-${props.item.shelfColor} text-shelf` : 'text-muted-foreground'">{{ props.item.shelfLabel }}</span>
        <span v-if="props.item.skippedToday" class="ml-1 whitespace-nowrap rounded-full border border-dashed border-line-strong px-2 py-0.5 text-[11px] text-muted-foreground">heute nicht</span>
        <span v-if="props.item.unavailableLabel" class="ml-1 inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-dashed border-line-strong px-2 py-0.5 text-[11px] text-warning">
          <MapPinOff class="size-3" />{{ props.item.unavailableLabel }}
        </span>
      </span>
    </label>
    <Button variant="ghost" class="size-11 shrink-0" aria-label="Eintrag löschen" @click="emit('delete')">
      <Trash2 class="size-4" />
    </Button>
  </li>
</template>
