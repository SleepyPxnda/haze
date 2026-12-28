<script setup lang="ts">
import { normalizeName } from '#shared/utils/names'
import type { ProductIconKey } from '#shared/utils/productIcons'
import { isProductIconKey } from '#shared/utils/productIcons'
import CpAlert from '~/components/cp/CpAlert.vue'
import ProductIconPicker from '~/components/products/ProductIconPicker.vue'
import ResponsiveDialog from '~/components/ResponsiveDialog.vue'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'

interface ProductRow { id: number, name: string, icon?: string | null }

const props = defineProps<{ open: boolean, product: ProductRow | null }>()
const emit = defineEmits<{ 'update:open': [boolean], 'saved': [] }>()

const name = ref('')
const icon = ref<ProductIconKey | null>(null)
const error = ref('')
const saving = ref(false)

watch(() => props.open, (open) => {
  if (open) {
    const savedIcon = props.product?.icon
    name.value = props.product?.name ?? ''
    icon.value = isProductIconKey(savedIcon) ? savedIcon : null
    error.value = ''
  }
})

function focusNameOfNewProduct(event: Event) {
  if (props.product) return
  event.preventDefault()
  document.getElementById('product-name')?.focus()
}

async function save() {
  error.value = ''
  if (normalizeName(name.value) === '') {
    error.value = 'Bitte einen Namen eingeben.'
    return
  }
  saving.value = true
  const body = { name: name.value, icon: icon.value }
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
  <ResponsiveDialog :open="props.open" :title="props.product ? 'Produkt bearbeiten' : 'Neues Produkt'" @update:open="emit('update:open', $event)" @open-auto-focus="focusNameOfNewProduct">
    <form id="product-form" class="space-y-4" @submit.prevent="save">
      <div class="space-y-1.5">
        <Label for="product-name">Name</Label>
        <Input id="product-name" v-model="name" class="h-11" required />
      </div>
      <ProductIconPicker v-model="icon" :name="name" />
    </form>
    <template #footer>
      <div class="min-w-0 flex-1 space-y-3">
        <CpAlert v-if="error" state="danger" :title="error" />
        <div class="flex gap-2">
          <Button type="button" variant="outline" class="h-11 flex-1" @click="emit('update:open', false)">
            Abbrechen
          </Button>
          <Button type="submit" form="product-form" class="h-11 flex-1" :disabled="saving">
            Speichern
          </Button>
        </div>
      </div>
    </template>
  </ResponsiveDialog>
</template>
