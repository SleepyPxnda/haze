<script setup lang="ts">
import type { Unit } from '#shared/utils/quickInput'
import { Plus } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { sameName } from '#shared/utils/names'
import { parseQuickInput, quickInputPrefix } from '#shared/utils/quickInput'
import { Combobox, ComboboxAnchor, ComboboxItem, ComboboxList } from '~/components/ui/combobox'
import { Input } from '~/components/ui/input'
import { useIsOnline } from '~/composables/useIsOnline'

interface ProductOption { id: number, name: string, icon?: string | null }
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
}

const CREATE_NEW_VALUE = '__create_new__'

const props = defineProps<{ products: ProductOption[], listId: number }>()
const emit = defineEmits<{ added: [ListItemRow], 'added-offline': [{ productId: number, productName: string, icon: string | null, quantity: number, unit: Unit | null }], 'product-created': [] }>()

const isOnline = useIsOnline()
const text = ref('')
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

const suggestionsOpen = computed(() => parsed.value !== null && parsed.value.name !== '' && !matchedProduct.value)

function selectSuggestion(selected: unknown) {
  if (!selected || Array.isArray(selected)) return
  if (selected === CREATE_NEW_VALUE) {
    submit()
    return
  }
  text.value = quickInputPrefix(text.value) + (selected as ProductOption).name
  nextTick(() => inputRef.value?.$el?.focus())
}

function errorMessage(error: unknown, fallback: string): string {
  const statusMessage = (error as { data?: { statusMessage?: string } })?.data?.statusMessage
  return statusMessage ?? fallback
}

async function clearInput() {
  text.value = ''
  await nextTick()
  if (inputRef.value?.$el) inputRef.value.$el.value = ''
  inputRef.value?.$el?.focus()
}

async function submit() {
  if (!parsed.value || saving.value) return

  if (!matchedProduct.value && !isOnline.value) return

  const snapshotText = text.value
  const snapshotParsed = parsed.value
  const snapshotProduct = matchedProduct.value
  await clearInput()

  if (!isOnline.value) {
    if (!snapshotProduct) return
    emit('added-offline', { productId: snapshotProduct.id, productName: snapshotProduct.name, icon: snapshotProduct.icon ?? null, quantity: snapshotParsed.quantity, unit: snapshotParsed.unit })
    return
  }

  saving.value = true
  try {
    const created = await $fetch<ListItemRow>('/api/list-items', { method: 'POST', body: { listId: props.listId, text: snapshotText } })
    emit('added', created)
    if (!snapshotProduct) emit('product-created')
  }
  catch (error) {
    text.value = snapshotText
    toast.error(errorMessage(error, 'Eintrag konnte nicht hinzugefügt werden.'))
  }
  finally {
    saving.value = false
  }
}

defineExpose({ focus: () => inputRef.value?.$el?.focus() })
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
          aria-label="Eintrag hinzufügen"
          class="h-11 w-full text-base"
          @keydown.enter.prevent="submit"
        />
      </ComboboxAnchor>
      <ComboboxList v-if="suggestionsOpen">
        <ComboboxItem v-for="suggestion in suggestions" :key="suggestion.id" :value="suggestion">
          {{ suggestion.name }}
        </ComboboxItem>
        <ComboboxItem v-if="isUnknown && parsed && isOnline" :value="CREATE_NEW_VALUE" class="flex items-center gap-2">
          <Plus class="size-4" />
          „{{ parsed.name }}“ neu anlegen
        </ComboboxItem>
        <ComboboxItem v-else-if="isUnknown && parsed" value="__online_only__" disabled class="text-muted-foreground">
          Neue Produkte nur online
        </ComboboxItem>
      </ComboboxList>
    </Combobox>
  </div>
</template>
