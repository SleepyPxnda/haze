<script setup lang="ts">
import { normalizeName } from '#shared/utils/names'
import CpAlert from '~/components/cp/CpAlert.vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'

interface ProductRow { id: number, name: string }

const props = defineProps<{ open: boolean, product: ProductRow | null }>()
const emit = defineEmits<{ 'update:open': [boolean], 'saved': [] }>()

const name = ref('')
const error = ref('')
const saving = ref(false)

watch(() => props.open, (open) => {
  if (open) {
    name.value = props.product?.name ?? ''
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
  const body = { name: name.value }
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
