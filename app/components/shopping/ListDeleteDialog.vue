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

const props = defineProps<{ list: { id: number, name: string, entryCount: number } | null }>()
const emit = defineEmits<{ close: [], deleted: [] }>()

const description = computed(() => {
  if (!props.list) return ''
  return `„${props.list.name}“ mit ${props.list.entryCount} Einträgen löschen?`
})

async function confirm() {
  if (!props.list) return
  await $fetch(`/api/lists/${props.list.id}`, { method: 'DELETE' })
  emit('deleted')
  emit('close')
}
</script>

<template>
  <AlertDialog :open="props.list !== null" @update:open="(value: boolean) => !value && emit('close')">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Liste löschen?</AlertDialogTitle>
        <AlertDialogDescription>{{ description }}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Abbrechen</AlertDialogCancel>
        <AlertDialogAction variant="destructive" @click="confirm">
          Löschen
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
