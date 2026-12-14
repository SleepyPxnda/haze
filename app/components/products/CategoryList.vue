<script setup lang="ts">
import { Plus } from '@lucide/vue'
import CategoryDeleteDialog from '~/components/products/CategoryDeleteDialog.vue'
import CategoryFormDialog from '~/components/products/CategoryFormDialog.vue'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { useIsOnline } from '~/composables/useIsOnline'

interface CategoryRow {
  id: number
  name: string
  productCount: number
}

const props = defineProps<{ categories: CategoryRow[] }>()
const emit = defineEmits<{ changed: [] }>()

const isOnline = useIsOnline()

const formOpen = ref(false)
const editingCategory = ref<CategoryRow | null>(null)
const deletingCategory = ref<CategoryRow | null>(null)

function openCreate() {
  editingCategory.value = null
  formOpen.value = true
}

function openEdit(category: CategoryRow) {
  editingCategory.value = category
  formOpen.value = true
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <h2 class="text-heading">
        Kategorien
      </h2>
      <Button size="sm" class="h-11 md:h-7" :disabled="!isOnline" :title="isOnline ? undefined : 'Nur online'" :class="{ 'disabled:pointer-events-auto disabled:cursor-not-allowed': !isOnline }" @click="openCreate">
        <Plus class="size-4" />
        Neue Kategorie
      </Button>
    </div>

    <p v-if="props.categories.length === 0" class="py-10 text-center text-body text-muted-foreground">
      Noch keine Kategorien.
    </p>

    <ul v-else class="divide-y rounded-md border">
      <li
        v-for="category in props.categories"
        :key="category.id"
        class="flex items-center justify-between gap-3 px-4 py-3"
      >
        <div class="flex items-center gap-2">
          <span class="text-body">{{ category.name }}</span>
          <Badge variant="secondary" class="font-mono tabular-nums">{{ category.productCount }}</Badge>
        </div>
        <div class="flex items-center gap-1">
          <Button variant="ghost" size="sm" class="h-11 md:h-7" :disabled="!isOnline" :title="isOnline ? undefined : 'Nur online'" :class="{ 'disabled:pointer-events-auto disabled:cursor-not-allowed': !isOnline }" @click="openEdit(category)">
            Umbenennen
          </Button>
          <Button variant="ghost" size="sm" class="h-11 md:h-7" :disabled="!isOnline" :title="isOnline ? undefined : 'Nur online'" :class="{ 'disabled:pointer-events-auto disabled:cursor-not-allowed': !isOnline }" @click="deletingCategory = category">
            Löschen
          </Button>
        </div>
      </li>
    </ul>

    <CategoryFormDialog
      v-model:open="formOpen"
      :category="editingCategory"
      @saved="emit('changed')"
    />
    <CategoryDeleteDialog
      :category="deletingCategory"
      @close="deletingCategory = null"
      @deleted="emit('changed')"
    />
  </div>
</template>
