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

const props = defineProps<{ store: { id: number, name: string } | null }>()
const emit = defineEmits<{ close: [], deleted: [] }>()

async function confirm() {
  if (!props.store) return
  await $fetch(`/api/stores/${props.store.id}`, { method: 'DELETE' })
  emit('deleted')
  emit('close')
}
</script>

<template>
  <AlertDialog :open="props.store !== null" @update:open="(value: boolean) => !value && emit('close')">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Laden löschen?</AlertDialogTitle>
        <AlertDialogDescription>„{{ props.store?.name }}“ wird gelöscht.</AlertDialogDescription>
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
