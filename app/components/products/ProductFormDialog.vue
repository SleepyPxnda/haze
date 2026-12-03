<script setup lang="ts">
import { normalizeName } from '#shared/utils/names'
import CpAlert from '~/components/cp/CpAlert.vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'

interface CategoryRow { id: number, name: string }
interface ProductRow { id: number, name: string, categoryId: number | null }

const props = defineProps<{ open: boolean, product: ProductRow | null, categories: CategoryRow[] }>()
const emit = defineEmits<{ 'update:open': [boolean], 'saved': [] }>()

const name = ref('')
const categoryId = ref('none')
const error = ref('')
const saving = ref(false)

watch(() => props.open, (open) => {
  if (open) {
    name.value = props.product?.name ?? ''
    categoryId.value = props.product?.categoryId ? String(props.product.categoryId) : 'none'
    error.value = ''
  }
})

async function save() {
  error.value = ''
  if (normalizeName(name.value) === '') {
    error.value = 'Bitte einen Namen eingeben.'
    return
  }
  saving.value = true
  const body = { name: name.value, categoryId: categoryId.value === 'none' ? null : Number(categoryId.value) }
  try {
    if (props.product) {
      await $fetch(`/api/products/${props.product.id}`, { method: 'PATCH', body })
    }
    else {
      await $fetch('/api/products', { method: 'POST', body })
    }
    emit('update:open', false)
    emit('saved')
  }
  catch (fetchError) {
    error.value = (fetchError as { statusCode?: number }).statusCode === 409 ? 'Dieses Produkt gibt es schon.' : 'Speichern hat nicht geklappt.'
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <Dialog :open="props.open" @update:open="emit('update:open', $event)">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{{ props.product ? 'Produkt bearbeiten' : 'Neues Produkt' }}</DialogTitle>
      </DialogHeader>
      <form class="space-y-3" @submit.prevent="save">
        <div class="space-y-1.5">
          <Label for="product-name">Name</Label>
          <Input id="product-name" v-model="name" required autofocus />
        </div>
        <div class="space-y-1.5">
          <Label for="product-category">Kategorie</Label>
          <Select v-model="categoryId">
            <SelectTrigger id="product-category" class="w-full">
              <SelectValue />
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
        <CpAlert v-if="error" state="danger" :title="error" />
        <DialogFooter>
          <Button type="submit" :disabled="saving">
            Speichern
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
