<script setup lang="ts">
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '~/components/ui/alert-dialog'

const props = defineProps<{ product: { id: number, name: string } | null }>()
const emit = defineEmits<{ close: [], deleted: [] }>()

async function confirm() {
  if (!props.product) return
  await $fetch(`/api/products/${props.product.id}`, { method: 'DELETE' })
  emit('deleted')
  emit('close')
}
</script>

<template>
  <AlertDialog :open="props.product !== null" @update:open="(value: boolean) => !value && emit('close')">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Produkt löschen?</AlertDialogTitle>
        <AlertDialogDescription>„{{ props.product?.name }}“ wird gelöscht.</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Abbrechen</AlertDialogCancel>
        <AlertDialogAction @click="confirm">
          Löschen
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
