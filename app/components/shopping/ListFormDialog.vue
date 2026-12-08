<script setup lang="ts">
import { normalizeName } from '#shared/utils/names'
import CpAlert from '~/components/cp/CpAlert.vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'

interface ShoppingListOption { id: number, name: string, lastStoreId: number | null, openCount: number }

const props = defineProps<{ open: boolean, list: ShoppingListOption | null }>()
const emit = defineEmits<{ 'update:open': [boolean], 'saved': [ShoppingListOption] }>()

const name = ref('')
const error = ref('')
const saving = ref(false)

watch(() => props.open, (open) => {
  if (open) {
    name.value = props.list?.name ?? ''
    error.value = ''
  }
})

async function save() {
  error.value = ''
  const trimmed = normalizeName(name.value)
  if (trimmed === '') {
    error.value = 'Bitte einen Namen eingeben.'
    return
  }
  if (trimmed.length > 40) {
    error.value = 'Höchstens 40 Zeichen.'
    return
  }
  saving.value = true
  try {
    const saved = props.list
      ? await $fetch<ShoppingListOption>(`/api/lists/${props.list.id}`, { method: 'PATCH', body: { name: trimmed } })
      : await $fetch<ShoppingListOption>('/api/lists', { method: 'POST', body: { name: trimmed } })
    emit('update:open', false)
    emit('saved', saved)
  }
  catch (fetchError) {
    error.value = (fetchError as { statusCode?: number }).statusCode === 409 ? 'Diese Liste gibt es schon.' : 'Speichern hat nicht geklappt.'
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
        <DialogTitle>{{ props.list ? 'Liste umbenennen' : 'Neue Liste' }}</DialogTitle>
      </DialogHeader>
      <form class="space-y-3" @submit.prevent="save">
        <div class="space-y-1.5">
          <Label for="shopping-list-name">Name</Label>
          <Input id="shopping-list-name" v-model="name" maxlength="40" required autofocus />
        </div>
        <CpAlert v-if="error" state="danger" :title="error" />
        <DialogFooter>
          <DialogClose as-child>
            <Button type="button" variant="outline">
              Abbrechen
            </Button>
          </DialogClose>
          <Button type="submit" :disabled="saving">
            {{ props.list ? 'Speichern' : 'Anlegen' }}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
