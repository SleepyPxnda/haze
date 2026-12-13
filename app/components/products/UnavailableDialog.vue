<script setup lang="ts">
import { toast } from 'vue-sonner'
import { Checkbox } from '~/components/ui/checkbox'
import { Label } from '~/components/ui/label'
import ResponsiveDialog from '~/components/ResponsiveDialog.vue'
import { Button } from '~/components/ui/button'

interface StoreOption { id: number, name: string }
interface ProductRow { id: number, name: string, unavailableStoreIds: number[] }

const props = defineProps<{ open: boolean, product: ProductRow | null, stores: StoreOption[] }>()
const emit = defineEmits<{ 'update:open': [boolean], saved: [] }>()

const selectedStoreIds = ref<Set<number>>(new Set())
const saving = ref(false)

watch(() => props.open, (open) => {
  if (open) selectedStoreIds.value = new Set(props.product?.unavailableStoreIds ?? [])
})

function toggleStore(storeId: number, checked: boolean) {
  const next = new Set(selectedStoreIds.value)
  if (checked) next.add(storeId)
  else next.delete(storeId)
  selectedStoreIds.value = next
}

function errorMessage(error: unknown, fallback: string): string {
  const statusMessage = (error as { data?: { statusMessage?: string } })?.data?.statusMessage
  return statusMessage ?? fallback
}

async function save() {
  if (!props.product) return
  saving.value = true
  try {
    await $fetch(`/api/products/${props.product.id}/unavailable`, { method: 'PUT', body: { storeIds: [...selectedStoreIds.value] } })
    emit('update:open', false)
    emit('saved')
  }
  catch (error) {
    toast.error(errorMessage(error, 'Markierung konnte nicht gespeichert werden.'))
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <ResponsiveDialog :open="props.open" :title="`${props.product?.name ?? ''} – wo gibt es das nicht?`" @update:open="emit('update:open', $event)">
    <div class="space-y-3">
      <div v-for="store in props.stores" :key="store.id" class="flex items-center gap-2">
        <Checkbox
          :id="`unavailable-store-${store.id}`"
          :model-value="selectedStoreIds.has(store.id)"
          class="size-5"
          @update:model-value="(value) => toggleStore(store.id, value === true)"
        />
        <Label :for="`unavailable-store-${store.id}`" class="cursor-pointer text-body">
          {{ store.name }}
        </Label>
      </div>
      <p v-if="props.stores.length === 0" class="text-small text-muted-foreground">
        Noch kein Laden angelegt.
      </p>
    </div>
    <template #footer>
      <Button type="button" :disabled="saving" @click="save">
        Speichern
      </Button>
      <Button type="button" variant="ghost" @click="emit('update:open', false)">
        Abbrechen
      </Button>
    </template>
  </ResponsiveDialog>
</template>
