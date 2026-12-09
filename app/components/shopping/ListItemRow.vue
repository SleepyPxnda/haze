<script setup lang="ts">
import type { Unit } from '#shared/utils/quickInput'
import { Trash2 } from '@lucide/vue'
import { formatQuantity } from '#shared/utils/quickInput'
import { Button } from '~/components/ui/button'
import { Checkbox } from '~/components/ui/checkbox'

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

const props = defineProps<{ item: ListItemRow }>()
const emit = defineEmits<{ toggle: [], delete: [] }>()

const quantityLabel = computed(() => formatQuantity(props.item.quantity, props.item.unit))
</script>

<template>
  <li class="flex items-center gap-2 px-2 py-1">
    <button type="button" class="flex min-w-0 flex-1 items-center gap-2 text-left" @click="emit('toggle')">
      <span class="flex size-11 shrink-0 items-center justify-center">
        <Checkbox :model-value="props.item.checked" class="pointer-events-none size-5" tabindex="-1" />
      </span>
      <span
        class="min-w-0 flex-1 text-body"
        :class="props.item.checked ? 'text-muted-foreground line-through' : ''"
      >
        <span v-if="quantityLabel" class="text-muted-foreground">{{ quantityLabel }}</span>
        {{ props.item.productName }}
        <span v-if="props.item.skippedToday" class="ml-1 whitespace-nowrap rounded-full border border-dashed border-line-strong px-2 py-0.5 text-[11px] text-muted-foreground">heute nicht</span>
      </span>
    </button>
    <Button variant="ghost" class="size-11 shrink-0" aria-label="Eintrag löschen" @click="emit('delete')">
      <Trash2 class="size-4" />
    </Button>
  </li>
</template>
