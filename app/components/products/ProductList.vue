<script setup lang="ts">
import { Plus } from '@lucide/vue'
import ProductDeleteDialog from '~/components/products/ProductDeleteDialog.vue'
import ProductFormDialog from '~/components/products/ProductFormDialog.vue'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'

interface CategoryRow { id: number, name: string }
interface ProductRow { id: number, name: string, categoryId: number | null, categoryName: string | null }

const props = defineProps<{ products: ProductRow[], categories: CategoryRow[] }>()
const emit = defineEmits<{ changed: [] }>()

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

function openCreate() {
  editingProduct.value = null
  formOpen.value = true
}

function openEdit(productRow: ProductRow) {
  editingProduct.value = productRow
  formOpen.value = true
}

const hasFilters = computed(() => search.value !== '' || categoryFilter.value !== '')
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <h2 class="text-heading">
        Produkte
      </h2>
      <Button size="sm" @click="openCreate">
        <Plus class="size-4" />
        Neues Produkt
      </Button>
    </div>

    <div class="flex flex-col gap-2 sm:flex-row">
      <Input v-model="search" placeholder="Suchen…" class="sm:max-w-xs" />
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
        <div>
          <div class="text-body">
            {{ productRow.name }}
          </div>
          <div class="text-small text-muted-foreground">
            {{ productRow.categoryName ?? 'Ohne Kategorie' }}
          </div>
        </div>
        <div class="flex items-center gap-1">
          <Button variant="ghost" size="sm" @click="openEdit(productRow)">
            Bearbeiten
          </Button>
          <Button variant="ghost" size="sm" @click="deletingProduct = productRow">
            Löschen
          </Button>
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
  </div>
</template>
