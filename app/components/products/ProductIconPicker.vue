<script setup lang="ts">
import type { ProductIconKey } from '#shared/utils/productIcons'
import { productIconFor, productIconLabel, searchProductIcons } from '#shared/utils/productIcons'
import ProductTile from '~/components/products/ProductTile.vue'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { productIconComponents } from '~/utils/productIconComponents'

const props = defineProps<{ name: string, modelValue: ProductIconKey | null }>()
const emit = defineEmits<{ 'update:modelValue': [ProductIconKey | null] }>()

const search = ref('')
const groups = computed(() => searchProductIcons(search.value))
const shownLabel = computed(() => productIconLabel(productIconFor(props.name, props.modelValue)))
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="mb-1.5 text-sm font-medium">
      Icon
    </legend>
    <div class="flex items-center gap-3">
      <ProductTile :name="props.name" :icon="props.modelValue" />
      <div class="min-w-0 flex-1">
        <p class="text-body">
          {{ shownLabel }}
        </p>
        <p class="text-small text-muted-foreground">
          {{ props.modelValue === null ? 'automatisch nach dem Namen' : 'selbst gewählt' }}
        </p>
      </div>
      <Button type="button" variant="secondary" class="h-11 shrink-0 bg-surface-raised" :disabled="props.modelValue === null" @click="emit('update:modelValue', null)">
        Automatisch
      </Button>
    </div>
    <Input v-model="search" type="search" placeholder="Icon suchen, z. B. Käse" aria-label="Icon suchen" class="h-11" @keydown.enter.prevent />
    <p v-if="groups.length === 0" class="py-4 text-center text-small text-muted-foreground">
      Kein Icon gefunden.
    </p>
    <div v-for="group in groups" :key="group.label" class="space-y-1.5">
      <p class="text-small text-muted-foreground">
        {{ group.label }}
      </p>
      <div class="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1">
        <label
          v-for="option in group.icons"
          :key="option.key"
          :title="option.label"
          class="relative flex h-11 cursor-pointer items-center justify-center rounded-md border has-focus-visible:outline-2 has-focus-visible:outline-ring"
          :class="props.modelValue === option.key ? 'border-tool bg-tool-subtle text-tool' : 'border-transparent hover:bg-surface-raised'"
        >
          <input
            type="radio"
            name="product-icon"
            class="sr-only"
            :value="option.key"
            :checked="props.modelValue === option.key"
            :aria-label="option.label"
            @change="emit('update:modelValue', option.key)"
          >
          <component :is="productIconComponents[option.key]" class="size-5" aria-hidden="true" />
        </label>
      </div>
    </div>
  </fieldset>
</template>
