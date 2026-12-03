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

const props = defineProps<{ category: { id: number, name: string, productCount: number } | null }>()
const emit = defineEmits<{ close: [], deleted: [] }>()

const description = computed(() => {
  if (!props.category) return ''
  if (props.category.productCount === 0) return `„${props.category.name}“ wird gelöscht.`
  if (props.category.productCount === 1) return '1 Produkt verliert seine Kategorie.'
  return `${props.category.productCount} Produkte verlieren ihre Kategorie.`
})

async function confirm() {
  if (!props.category) return
  await $fetch(`/api/categories/${props.category.id}`, { method: 'DELETE' })
  emit('deleted')
  emit('close')
}
</script>

<template>
  <AlertDialog :open="props.category !== null" @update:open="(value: boolean) => !value && emit('close')">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Kategorie löschen?</AlertDialogTitle>
        <AlertDialogDescription>{{ description }}</AlertDialogDescription>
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
