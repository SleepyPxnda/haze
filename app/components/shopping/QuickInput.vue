<script setup lang="ts">
import type { Unit } from '#shared/utils/quickInput'
import { toast } from 'vue-sonner'
import { suggestCategory } from '#shared/utils/categorySuggestion'
import { sameName } from '#shared/utils/names'
import { parseQuickInput, quickInputPrefix } from '#shared/utils/quickInput'
import { Button } from '~/components/ui/button'
import { Combobox, ComboboxAnchor, ComboboxItem, ComboboxList } from '~/components/ui/combobox'
import { Input } from '~/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'

interface CategoryOption { id: number, name: string }
interface ProductOption { id: number, name: string, categoryId: number | null }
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

const props = defineProps<{ products: ProductOption[], categories: CategoryOption[], listId: number }>()
const emit = defineEmits<{ added: [ListItemRow], 'product-created': [] }>()

const text = ref('')
const manualCategoryId = ref<number | null | undefined>(undefined)
const saving = ref(false)
const inputRef = useTemplateRef('inputRef')

const parsed = computed(() => parseQuickInput(text.value))
const matchedProduct = computed(() => parsed.value ? props.products.find(candidate => sameName(candidate.name, parsed.value!.name)) : undefined)
const isUnknown = computed(() => parsed.value !== null && matchedProduct.value === undefined)

const suggestions = computed(() => {
  if (!parsed.value || parsed.value.name === '') return []
  const query = parsed.value.name.toLowerCase()
  return props.products.filter(product => product.name.toLowerCase().includes(query)).slice(0, 5)
})

const suggestionsOpen = computed(() => suggestions.value.length > 0 && !matchedProduct.value)

const suggestedCategoryId = computed(() => {
  if (!isUnknown.value || !parsed.value) return null
  return suggestCategory(parsed.value.name, props.products)
})

watch(() => parsed.value?.name, () => {
  manualCategoryId.value = undefined
})

const effectiveCategoryId = computed<number | null | undefined>(() => {
  if (manualCategoryId.value !== undefined) return manualCategoryId.value
  return suggestedCategoryId.value ?? undefined
})

const categorySelectValue = computed<string | undefined>({
  get: () => {
    if (effectiveCategoryId.value === undefined) return undefined
    return effectiveCategoryId.value === null ? 'none' : String(effectiveCategoryId.value)
  },
  set: (value) => {
    manualCategoryId.value = value === undefined || value === 'none' ? null : Number(value)
  },
})

const canSubmit = computed(() => {
  if (!parsed.value) return false
  if (matchedProduct.value) return true
  return effectiveCategoryId.value !== undefined
})

function selectSuggestion(selected: unknown) {
  if (!selected || Array.isArray(selected)) return
  text.value = quickInputPrefix(text.value) + (selected as ProductOption).name
  nextTick(() => inputRef.value?.$el?.focus())
}

function errorMessage(error: unknown, fallback: string): string {
  const statusMessage = (error as { data?: { statusMessage?: string } })?.data?.statusMessage
  return statusMessage ?? fallback
}

async function submit() {
  if (!canSubmit.value || saving.value) return

  const snapshotText = text.value
  const snapshotManualCategory = manualCategoryId.value
  const isNewProduct = !matchedProduct.value
  const payload: { listId: number, text: string, categoryId?: number | null } = { listId: props.listId, text: snapshotText }
  if (isNewProduct) {
    payload.categoryId = effectiveCategoryId.value ?? null
  }

  text.value = ''
  manualCategoryId.value = undefined
  await nextTick()
  if (inputRef.value?.$el) inputRef.value.$el.value = ''
  inputRef.value?.$el?.focus()

  saving.value = true
  try {
    const created = await $fetch<ListItemRow>('/api/list-items', { method: 'POST', body: payload })
    emit('added', created)
    if (isNewProduct) emit('product-created')
  }
  catch (error) {
    text.value = snapshotText
    manualCategoryId.value = snapshotManualCategory
    toast.error(errorMessage(error, 'Eintrag konnte nicht hinzugefügt werden.'))
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="space-y-2">
    <Combobox
      :ignore-filter="true"
      :open="suggestionsOpen"
      @update:model-value="selectSuggestion"
    >
      <ComboboxAnchor>
        <Input
          ref="inputRef"
          v-model="text"
          placeholder="z. B. 2 Milch"
          class="h-11 w-full text-base"
          @keydown.enter.prevent="submit"
        />
      </ComboboxAnchor>
      <ComboboxList v-if="suggestions.length > 0">
        <ComboboxItem v-for="suggestion in suggestions" :key="suggestion.id" :value="suggestion">
          {{ suggestion.name }}
        </ComboboxItem>
      </ComboboxList>
    </Combobox>

    <div v-if="isUnknown && parsed" class="flex flex-wrap items-center gap-2 rounded-md border border-line p-3">
      <span class="text-small text-muted-foreground">
        Neues Produkt „{{ parsed.name }}“
      </span>
      <Select :model-value="categorySelectValue" @update:model-value="categorySelectValue = $event as string">
        <SelectTrigger class="h-11 w-48">
          <SelectValue placeholder="Kategorie wählen" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">
            Ohne Kategorie
          </SelectItem>
          <SelectItem v-for="category in props.categories" :key="category.id" :value="String(category.id)">
            {{ category.name }}
          </SelectItem>
        </SelectContent>
      </Select>
      <Button size="sm" :disabled="!canSubmit || saving" @click="submit">
        Hinzufügen
      </Button>
    </div>
  </div>
</template>
