<script setup lang="ts">
import { Ban, GripVertical, Plus, Undo2, X } from '@lucide/vue'
import { sameName } from '#shared/utils/names'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'

interface SectionInfo { shelfId: number, side: 'top' | 'bottom' | 'left' | 'right', part: number, label: string }
interface ProductOption { id: number, name: string }
interface ProductHere { productId: number, productName: string }
interface LocationInfo { label: string | null, unavailable: boolean }

const props = defineProps<{
  section: SectionInfo | null
  productsHere: ProductHere[]
  products: ProductOption[]
  locate: (productId: number) => LocationInfo
  unplaced: ProductOption[]
  unavailableHere: ProductOption[]
}>()
const emit = defineEmits<{
  'add': [{ productId: number }]
  'create-and-add': [{ name: string }]
  'remove-from-section': [{ productId: number }]
  'mark-unavailable': [{ productId: number }]
  'unmark-unavailable': [{ productId: number }]
  'drag-start': [{ productId: number }]
}>()

const query = ref('')
const highlightIndex = ref(0)
const inputRef = useTemplateRef('inputRef')

type Suggestion = { kind: 'product', product: ProductOption, where: string } | { kind: 'create', name: string }

const hereIds = computed(() => new Set(props.productsHere.map(item => item.productId)))

const suggestions = computed<Suggestion[]>(() => {
  const trimmed = query.value.trim()
  if (trimmed === '') return []
  const lower = trimmed.toLowerCase()
  const matches = props.products
    .filter(product => !hereIds.value.has(product.id) && product.name.toLowerCase().includes(lower))
    .slice(0, 6)
    .map<Suggestion>((product) => {
      const info = props.locate(product.id)
      const where = info.unavailable ? 'gibt es hier nicht' : (info.label ?? 'noch ohne Platz')
      return { kind: 'product', product, where }
    })
  const exactMatch = props.products.some(product => sameName(product.name, trimmed))
  if (!exactMatch) matches.push({ kind: 'create', name: trimmed })
  return matches
})

watch(suggestions, () => { highlightIndex.value = 0 })

watch(() => props.section, () => {
  query.value = ''
  highlightIndex.value = 0
  nextTick(() => inputRef.value?.$el?.focus())
}, { immediate: true })

function refocus() {
  nextTick(() => inputRef.value?.$el?.focus())
}

function choose(suggestion: Suggestion) {
  if (suggestion.kind === 'create') emit('create-and-add', { name: suggestion.name })
  else emit('add', { productId: suggestion.product.id })
  query.value = ''
  highlightIndex.value = 0
  refocus()
}

function onKeydown(event: KeyboardEvent) {
  if (suggestions.value.length === 0) return
  if (event.key === 'ArrowDown') {
    highlightIndex.value = Math.min(highlightIndex.value + 1, suggestions.value.length - 1)
    event.preventDefault()
  }
  else if (event.key === 'ArrowUp') {
    highlightIndex.value = Math.max(highlightIndex.value - 1, 0)
    event.preventDefault()
  }
  else if (event.key === 'Enter') {
    const chosen = suggestions.value[highlightIndex.value]
    if (chosen) choose(chosen)
    event.preventDefault()
  }
}

function onDragStart(event: DragEvent, productId: number) {
  event.dataTransfer?.setData('text/plain', String(productId))
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
  emit('drag-start', { productId })
}

const sortedUnplaced = computed(() => [...props.unplaced].sort((first, second) => first.name.localeCompare(second.name, 'de', { sensitivity: 'base' })))
const sortedUnavailable = computed(() => [...props.unavailableHere].sort((first, second) => first.name.localeCompare(second.name, 'de', { sensitivity: 'base' })))
</script>

<template>
  <div class="flex h-full min-h-0 flex-col">
    <div class="shrink-0 border-b border-line px-4 py-3">
      <h2 class="text-heading">
        {{ props.section ? 'Was steht hier?' : 'Produkte einsortieren' }}
      </h2>
      <p class="text-small text-muted-foreground">
        {{ props.section?.label ?? 'Klick auf einen Abschnitt im Plan.' }}
      </p>
    </div>

    <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
      <div v-if="props.section" class="space-y-1.5">
        <div class="relative">
          <Input
            ref="inputRef"
            v-model="query"
            placeholder="Produkt suchen oder neu anlegen"
            aria-label="Produkt suchen oder neu anlegen"
            role="combobox"
            aria-controls="product-place-suggestions"
            :aria-expanded="suggestions.length > 0"
            :aria-activedescendant="suggestions.length > 0 ? `product-place-suggestion-${highlightIndex}` : undefined"
            class="h-10 w-full"
            @keydown="onKeydown"
          />
        </div>
        <div v-if="suggestions.length > 0" id="product-place-suggestions" role="listbox" class="overflow-hidden rounded-md border border-line-strong">
          <div
            v-for="(suggestion, index) in suggestions"
            :id="`product-place-suggestion-${index}`"
            :key="suggestion.kind === 'create' ? '__create__' : suggestion.product.id"
            role="option"
            :aria-selected="index === highlightIndex"
            class="flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-small"
            :class="index === highlightIndex ? 'bg-accent text-accent-foreground' : 'hover:bg-accent hover:text-accent-foreground'"
            @click="choose(suggestion)"
          >
            <span v-if="suggestion.kind === 'create'" class="flex items-center gap-1.5">
              <Plus class="size-3.5" />
              „{{ suggestion.name }}“ neu anlegen
            </span>
            <template v-else>
              <span>{{ suggestion.product.name }}</span>
              <span class="shrink-0 text-muted-foreground">{{ suggestion.where }}</span>
            </template>
          </div>
        </div>

        <div class="space-y-1 pt-2">
          <p class="flex items-center justify-between text-small text-muted-foreground">
            <span>In diesem Abschnitt</span>
            <span class="font-mono">{{ props.productsHere.length }}</span>
          </p>
          <p v-if="props.productsHere.length === 0" class="text-small text-muted-foreground">
            Noch nichts hier.
          </p>
          <div v-else class="space-y-1">
            <div v-for="item in props.productsHere" :key="item.productId" class="flex items-center justify-between gap-2 rounded-md px-1 py-1 text-small hover:bg-accent">
              <span class="min-w-0 flex-1 truncate">{{ item.productName }}</span>
              <Button type="button" variant="ghost" size="icon" class="size-7 shrink-0" :aria-label="`${item.productName} aus diesem Abschnitt entfernen`" title="Aus diesem Abschnitt entfernen" @click="emit('remove-from-section', { productId: item.productId })">
                <X class="size-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div class="space-y-1">
        <p class="flex items-center justify-between text-small text-muted-foreground">
          <span>Noch ohne Platz</span>
          <span class="font-mono">{{ sortedUnplaced.length }}</span>
        </p>
        <p v-if="sortedUnplaced.length === 0" class="text-small text-muted-foreground">
          Alles einsortiert.
        </p>
        <div v-else class="space-y-1">
          <div
            v-for="product in sortedUnplaced"
            :key="product.id"
            draggable="true"
            class="flex cursor-grab items-center gap-2 rounded-md px-1 py-1 text-small hover:bg-accent"
            @dragstart="(event) => onDragStart(event, product.id)"
          >
            <GripVertical class="size-4 shrink-0 text-muted-foreground" />
            <span class="min-w-0 flex-1 truncate">{{ product.name }}</span>
            <Button type="button" variant="ghost" size="icon" class="size-7 shrink-0 text-muted-foreground" :aria-label="`${product.name}: Gibt es hier nicht`" title="Gibt es hier nicht" @click="emit('mark-unavailable', { productId: product.id })">
              <Ban class="size-4" />
            </Button>
          </div>
        </div>
        <p class="pt-1 text-small text-muted-foreground">
          In den Plan ziehen, um es dort einzusortieren.
        </p>
      </div>
    </div>

    <div class="mt-auto shrink-0 border-t border-line px-4 py-3">
      <p class="flex items-center justify-between text-small text-muted-foreground">
        <span class="flex items-center gap-1.5">
          <Ban class="size-3.5" />
          Gibt es hier nicht
        </span>
        <span class="font-mono">{{ sortedUnavailable.length }}</span>
      </p>
      <p v-if="sortedUnavailable.length === 0" class="text-small text-muted-foreground">
        Nichts.
      </p>
      <div v-else class="space-y-1">
        <div v-for="product in sortedUnavailable" :key="product.id" class="flex items-center justify-between gap-2 rounded-md px-1 py-1 text-small">
          <span class="min-w-0 flex-1 truncate text-muted-foreground">{{ product.name }}</span>
          <Button type="button" variant="ghost" size="sm" @click="emit('unmark-unavailable', { productId: product.id })">
            <Undo2 class="size-4" />
            Zurücknehmen
          </Button>
        </div>
      </div>
    </div>
  </div>
</template>
