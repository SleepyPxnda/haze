<script setup lang="ts">
import { productIconFor } from '#shared/utils/productIcons'
import type { ShelfColor } from '#shared/utils/shelfColors'
import { productIconComponents } from '~/utils/productIconComponents'

const props = defineProps<{ name: string, icon?: string | null, shelfColor?: ShelfColor | null }>()

const iconComponent = computed(() => productIconComponents[productIconFor(props.name, props.icon)])
const colorClass = computed(() => props.shelfColor ? `shelf-color-${props.shelfColor} bg-shelf-tile text-shelf` : 'bg-surface-raised text-ink-muted')
</script>

<template>
  <span class="flex size-9 shrink-0 items-center justify-center rounded-md" :class="colorClass" aria-hidden="true">
    <component :is="iconComponent" class="size-5" />
  </span>
</template>
