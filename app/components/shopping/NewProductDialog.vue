<script setup lang="ts">
import type { Unit } from '#shared/utils/quickInput'
import { Plus } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { formatQuantity } from '#shared/utils/quickInput'
import ResponsiveDialog from '~/components/ResponsiveDialog.vue'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'

interface CategoryOption { id: number, name: string }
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

const props = defineProps<{
  open: boolean
  listId: number
  prefix: string
  initialName: string
  quantity: number
  unit: Unit | null
  categories: CategoryOption[]
  suggestedCategoryId: number | null
}>()
const emit = defineEmits<{ 'update:open': [boolean], created: [ListItemRow] }>()

const name = ref('')
const manualCategoryId = ref<number | null | undefined>(undefined)
const saving = ref(false)

watch(() => props.open, (open) => {
  if (!open) return
  name.value = props.initialName
  manualCategoryId.value = undefined
})

const effectiveCategoryId = computed<number | null | undefined>(() => {
  if (manualCategoryId.value !== undefined) return manualCategoryId.value
  return props.suggestedCategoryId ?? undefined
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

const quantityLabel = computed(() => props.unit === null
  ? `${props.quantity.toLocaleString('de-DE')} Stück`
  : formatQuantity(props.quantity, props.unit))

const canSubmit = computed(() => name.value.trim() !== '' && effectiveCategoryId.value !== undefined)

function errorMessage(error: unknown, fallback: string): string {
  const statusMessage = (error as { data?: { statusMessage?: string } })?.data?.statusMessage
  return statusMessage ?? fallback
}

async function submit() {
  if (!canSubmit.value || saving.value) return
  saving.value = true
  try {
    const created = await $fetch<ListItemRow>('/api/list-items', {
      method: 'POST',
      body: { listId: props.listId, text: props.prefix + name.value, categoryId: effectiveCategoryId.value ?? null },
    })
    emit('update:open', false)
    emit('created', created)
  }
  catch (error) {
    toast.error(errorMessage(error, 'Produkt konnte nicht angelegt werden.'))
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <ResponsiveDialog title="Neues Produkt" :open="props.open" @update:open="emit('update:open', $event)">
    <form class="space-y-4" @submit.prevent="submit">
      <div class="space-y-1.5">
        <Label for="new-product-name">Name</Label>
        <Input id="new-product-name" v-model="name" class="h-11" required autofocus />
      </div>
      <div class="space-y-1">
        <span class="text-small text-muted-foreground">Menge</span>
        <p class="text-body">
          {{ quantityLabel }}
        </p>
      </div>
      <div class="space-y-1.5">
        <Label for="new-product-category">Kategorie</Label>
        <Select :model-value="categorySelectValue" @update:model-value="categorySelectValue = $event as string">
          <SelectTrigger id="new-product-category" class="h-11 w-full">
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
      </div>
    </form>
    <template #footer>
      <Button type="button" variant="outline" class="h-11 flex-1" @click="emit('update:open', false)">
        Abbrechen
      </Button>
      <Button type="button" class="h-11 flex-1" :disabled="!canSubmit || saving" @click="submit">
        <Plus class="size-4" />
        Anlegen
      </Button>
    </template>
  </ResponsiveDialog>
</template>
