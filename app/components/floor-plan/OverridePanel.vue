<script setup lang="ts">
import { Pencil, Plus, Trash2 } from '@lucide/vue'
import { Button } from '~/components/ui/button'
import { Combobox, ComboboxAnchor, ComboboxItem, ComboboxList } from '~/components/ui/combobox'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'

interface ProductOption { id: number, name: string }
interface OverrideRow { id: number, productId: number, productName: string, shelfId: number, side: 'top' | 'bottom' | 'left' | 'right', part: number, label: string }
interface OverrideFormView { productId: number | null, categoryLocationText: string | null, sectionLabel: string | null, replacesText: string | null, canSave: boolean }

const props = defineProps<{ products: ProductOption[], overrides: OverrideRow[], form: OverrideFormView | null }>()
const emit = defineEmits<{ add: [], edit: [OverrideRow], delete: [number], 'select-product': [number | null], save: [], cancel: [] }>()

const text = ref('')
const inputRef = useTemplateRef('inputRef')

const suggestions = computed(() => {
  const query = text.value.trim().toLowerCase()
  if (query === '') return []
  return props.products.filter(product => product.name.toLowerCase().includes(query)).slice(0, 5)
})

const suggestionsOpen = computed(() => {
  if (suggestions.value.length === 0) return false
  const exactMatch = props.products.find(product => product.id === props.form?.productId)
  return exactMatch?.name !== text.value
})

const sortedOverrides = computed(() =>
  [...props.overrides].sort((first, second) => first.productName.localeCompare(second.productName, 'de', { sensitivity: 'base' })),
)

watch(() => props.form?.productId ?? null, (productId) => {
  if (productId === null) return
  const product = props.products.find(candidate => candidate.id === productId)
  if (product) text.value = product.name
}, { immediate: true })

watch(() => props.form === null, (closed) => {
  if (closed) text.value = ''
})

watch(text, (value) => {
  if (!props.form || props.form.productId === null) return
  const product = props.products.find(candidate => candidate.id === props.form!.productId)
  if (product?.name !== value) emit('select-product', null)
}, { flush: 'post' })

function selectSuggestion(selected: unknown) {
  if (!selected || Array.isArray(selected)) return
  const product = selected as ProductOption
  text.value = product.name
  emit('select-product', product.id)
  nextTick(() => inputRef.value?.$el?.blur())
}
</script>

<template>
  <div class="space-y-4 rounded-md border border-line p-4">
    <template v-if="form === null">
      <p class="text-small text-muted-foreground">
        Produkte, die in diesem Laden woanders stehen als ihre Kategorie.
      </p>

      <div v-if="sortedOverrides.length > 0" class="space-y-1">
        <div
          v-for="row in sortedOverrides"
          :key="row.id"
          class="flex items-center justify-between gap-2 rounded-md px-1 py-1 text-small"
        >
          <span class="min-w-0 truncate">{{ row.productName }} → {{ row.label }}</span>
          <div class="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              :aria-label="`Ausnahme für ${row.productName} ändern`"
              @click="emit('edit', row)"
            >
              <Pencil class="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              :aria-label="`Ausnahme für ${row.productName} löschen`"
              @click="emit('delete', row.id)"
            >
              <Trash2 class="size-4" />
            </Button>
          </div>
        </div>
      </div>
      <p v-else class="text-small text-muted-foreground">
        Noch keine Ausnahmen.
      </p>

      <Button type="button" variant="outline" size="sm" @click="emit('add')">
        <Plus class="size-4" />
        Ausnahme hinzufügen
      </Button>
    </template>

    <template v-else>
      <div class="space-y-1.5">
        <Label for="override-product">Produkt</Label>
        <Combobox
          :ignore-filter="true"
          :open="suggestionsOpen"
          @update:model-value="selectSuggestion"
        >
          <ComboboxAnchor>
            <Input
              id="override-product"
              ref="inputRef"
              v-model="text"
              placeholder="Produkt suchen"
              class="h-11 w-full"
            />
          </ComboboxAnchor>
          <ComboboxList v-if="suggestions.length > 0">
            <ComboboxItem v-for="suggestion in suggestions" :key="suggestion.id" :value="suggestion">
              {{ suggestion.name }}
            </ComboboxItem>
          </ComboboxList>
        </Combobox>
        <p v-if="form.categoryLocationText" class="text-small text-muted-foreground">
          {{ form.categoryLocationText }}
        </p>
      </div>

      <div v-if="form.productId !== null" class="space-y-1.5">
        <Label>Abschnitt</Label>
        <p class="text-small text-muted-foreground">
          {{ form.sectionLabel ?? 'Tippe im Plan auf den Abschnitt.' }}
        </p>
      </div>

      <p v-if="form.replacesText" class="text-small text-muted-foreground">
        {{ form.replacesText }}
      </p>

      <div class="flex items-center gap-2">
        <Button type="button" size="sm" :disabled="!form.canSave" @click="emit('save')">
          Speichern
        </Button>
        <Button type="button" variant="ghost" size="sm" @click="emit('cancel')">
          Abbrechen
        </Button>
      </div>
    </template>
  </div>
</template>
