<script setup lang="ts">
import { House, ShoppingBasket, Store } from '@lucide/vue'

withDefaults(defineProps<{ variant?: 'header' | 'bottom' }>(), { variant: 'header' })

const items = [
  { to: '/', label: 'Start', icon: House },
  { to: '/products', label: 'Produkte', icon: ShoppingBasket },
  { to: '/stores', label: 'Läden', icon: Store },
]
</script>

<template>
  <nav v-if="variant === 'header'" class="flex items-center gap-1">
    <NuxtLink
      v-for="item in items"
      :key="item.to"
      :to="item.to"
      class="flex items-center gap-1.5 rounded-md px-3 py-2 text-small font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
      active-class="text-tool bg-tool-subtle hover:bg-tool-subtle hover:text-tool"
    >
      <component :is="item.icon" class="size-4" />
      {{ item.label }}
    </NuxtLink>
  </nav>
  <nav v-else class="grid grid-cols-3 border-t bg-surface-raised">
    <NuxtLink
      v-for="item in items"
      :key="item.to"
      :to="item.to"
      class="flex flex-col items-center gap-1 py-2 text-small text-muted-foreground"
      active-class="text-tool"
    >
      <component :is="item.icon" class="size-5" />
      {{ item.label }}
    </NuxtLink>
  </nav>
</template>
