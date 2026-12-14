<script setup lang="ts">
import { EllipsisVertical, Plus } from '@lucide/vue'
import { toast } from 'vue-sonner'
import ProductDeleteDialog from '~/components/products/ProductDeleteDialog.vue'
import ProductFormDialog from '~/components/products/ProductFormDialog.vue'
import UnavailableDialog from '~/components/products/UnavailableDialog.vue'
import { Button } from '~/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'
import { Input } from '~/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'
import { useIsOnline } from '~/composables/useIsOnline'

interface CategoryRow { id: number, name: string }
interface StoreRow { id: number, name: string }
interface ProductRow { id: number, name: string, categoryId: number | null, categoryName: string | null, unavailableStoreIds: number[] }
interface ShoppingListOption { id: number, name: string }

const props = defineProps<{ products: ProductRow[], categories: CategoryRow[], stores: StoreRow[] }>()
const emit = defineEmits<{ changed: [] }>()

const isOnline = useIsOnline()

const route = useRoute()
const router = useRouter()

const search = computed({
  get: () => (route.query.q as string) ?? '',
  set: (value: string) => router.replace({ query: { ...route.query, q: value || undefined } }),
})

const categoryFilter = computed({
  get: () => (route.query.category as string) ?? '',
  set: (value: string) => router.replace({ query: { ...route.query, category: value || undefined } }),
})

const formOpen = ref(false)
const editingProduct = ref<ProductRow | null>(null)
const deletingProduct = ref<ProductRow | null>(null)
const unavailableProduct = ref<ProductRow | null>(null)
const unavailableOpen = ref(false)

function openCreate() {
  editingProduct.value = null
  formOpen.value = true
}

function openEdit(productRow: ProductRow) {
  editingProduct.value = productRow
  formOpen.value = true
}

function openUnavailable(productRow: ProductRow) {
  unavailableProduct.value = productRow
  unavailableOpen.value = true
}

function unavailableLabel(productRow: ProductRow): string | null {
  const count = productRow.unavailableStoreIds.length
  if (count === 0) return null
  if (count === props.stores.length) return 'in keinem Laden'
  if (count === 1) {
    const store = props.stores.find(candidate => candidate.id === productRow.unavailableStoreIds[0])
    return store ? `nicht bei ${store.name}` : null
  }
  return `nicht in ${count} Läden`
}

const hasFilters = computed(() => search.value !== '' || categoryFilter.value !== '')

const currentListIdKey = 'haze.currentListId'
const currentListId = ref<number | null>(null)
const currentListName = ref<string | null>(null)
const openProductIds = ref<Set<number>>(new Set())
const addingProductId = ref<number | null>(null)

async function loadCurrentList() {
  const lists = await $fetch<ShoppingListOption[]>('/api/lists').catch(() => [])
  const savedId = Number(localStorage.getItem(currentListIdKey))
  const resolvedEntry = lists.find(entry => entry.id === savedId) ?? lists[0] ?? null
  currentListId.value = resolvedEntry?.id ?? null
  currentListName.value = resolvedEntry?.name ?? null
  if (currentListId.value === null) return
  const items = await $fetch<{ productId: number, checked: boolean }[]>('/api/list-items', { query: { list: currentListId.value } }).catch(() => [])
  openProductIds.value = new Set(items.filter(item => !item.checked).map(item => item.productId))
}

onMounted(loadCurrentList)

function errorMessage(error: unknown, fallback: string): string {
  const statusMessage = (error as { data?: { statusMessage?: string } })?.data?.statusMessage
  return statusMessage ?? fallback
}

async function addToList(productRow: ProductRow) {
  if (currentListId.value === null || addingProductId.value !== null || !isOnline.value) return
  addingProductId.value = productRow.id
  try {
    await $fetch('/api/list-items', { method: 'POST', body: { listId: currentListId.value, productId: productRow.id } })
    openProductIds.value = new Set([...openProductIds.value, productRow.id])
    toast(`${productRow.name} auf ${currentListName.value ?? 'Liste'}.`)
  }
  catch (error) {
    toast.error(errorMessage(error, 'Konnte nicht auf die Liste gesetzt werden.'))
  }
  finally {
    addingProductId.value = null
  }
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-end">
      <Button size="sm" class="h-11 md:h-7" :disabled="!isOnline" :title="isOnline ? undefined : 'Nur online'" :class="{ 'disabled:pointer-events-auto disabled:cursor-not-allowed': !isOnline }" @click="openCreate">
        <Plus class="size-4" />
        Neues Produkt
      </Button>
    </div>

    <div class="flex flex-col gap-2 sm:flex-row">
      <Input v-model="search" placeholder="Suchen…" aria-label="Produkte suchen" class="h-11 sm:max-w-xs" />
      <Select :model-value="categoryFilter || 'all'" @update:model-value="categoryFilter = $event === 'all' ? '' : $event as string">
        <SelectTrigger class="sm:max-w-xs">
          <SelectValue placeholder="Alle Kategorien" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">
            Alle Kategorien
          </SelectItem>
          <SelectItem value="none">
            Ohne Kategorie
          </SelectItem>
          <SelectItem v-for="category in props.categories" :key="category.id" :value="String(category.id)">
            {{ category.name }}
          </SelectItem>
        </SelectContent>
      </Select>
    </div>

    <p v-if="props.products.length === 0 && hasFilters" class="py-10 text-center text-body text-muted-foreground">
      Nichts gefunden.
    </p>
    <p v-else-if="props.products.length === 0" class="py-10 text-center text-body text-muted-foreground">
      Leeres Regal – leg dein erstes Produkt an.
    </p>

    <ul v-else class="divide-y rounded-md border">
      <li
        v-for="productRow in props.products"
        :key="productRow.id"
        class="flex items-center justify-between gap-3 px-4 py-3"
      >
        <div class="min-w-0">
          <div class="text-body">
            {{ productRow.name }}
          </div>
          <div class="text-small text-muted-foreground">
            {{ productRow.categoryName ?? 'Ohne Kategorie' }}
          </div>
          <div v-if="openProductIds.has(productRow.id)" class="text-small text-muted-foreground">
            auf der Liste
          </div>
          <div v-if="unavailableLabel(productRow)" class="text-small text-muted-foreground">
            {{ unavailableLabel(productRow) }}
          </div>
        </div>
        <div class="flex shrink-0 items-center gap-1">
          <Button size="sm" class="size-11 md:h-7 md:w-auto md:px-2.5" :disabled="addingProductId === productRow.id || !isOnline" :title="isOnline ? undefined : 'Nur online'" :class="{ 'disabled:pointer-events-auto disabled:cursor-not-allowed': !isOnline }" @click="addToList(productRow)">
            <Plus class="size-4" />
            <span class="hidden md:inline">Auf Liste</span>
            <span class="sr-only md:hidden">Auf Liste</span>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger as-child>
              <Button variant="ghost" size="icon" class="size-11 md:size-7" aria-label="Produkt bearbeiten">
                <EllipsisVertical class="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem :disabled="!isOnline" class="flex-col items-start gap-0.5" @select="openEdit(productRow)">
                <span>Bearbeiten</span>
                <span v-if="!isOnline" class="text-small text-muted-foreground">Nur online</span>
              </DropdownMenuItem>
              <DropdownMenuItem :disabled="!isOnline" class="flex-col items-start gap-0.5" @select="openUnavailable(productRow)">
                <span>Nicht überall erhältlich …</span>
                <span v-if="!isOnline" class="text-small text-muted-foreground">Nur online</span>
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" :disabled="!isOnline" class="flex-col items-start gap-0.5" @select="deletingProduct = productRow">
                <span>Löschen</span>
                <span v-if="!isOnline" class="text-small text-muted-foreground">Nur online</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </li>
    </ul>

    <ProductFormDialog
      v-model:open="formOpen"
      :product="editingProduct"
      :categories="props.categories"
      @saved="emit('changed')"
    />
    <ProductDeleteDialog
      :product="deletingProduct"
      @close="deletingProduct = null"
      @deleted="emit('changed')"
    />
    <UnavailableDialog
      v-model:open="unavailableOpen"
      :product="unavailableProduct"
      :stores="props.stores"
      @saved="emit('changed')"
    />
  </div>
</template>
