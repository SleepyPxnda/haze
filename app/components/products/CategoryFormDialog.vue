<script setup lang="ts">
import { normalizeName } from '#shared/utils/names'
import CpAlert from '~/components/cp/CpAlert.vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'

const props = defineProps<{ open: boolean, category: { id: number, name: string } | null }>()
const emit = defineEmits<{ 'update:open': [boolean], 'saved': [] }>()

const name = ref('')
const error = ref('')
const saving = ref(false)

watch(() => props.open, (open) => {
  if (open) {
    name.value = props.category?.name ?? ''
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
  try {
    if (props.category) {
      await $fetch(`/api/categories/${props.category.id}`, { method: 'PATCH', body: { name: name.value } })
    }
    else {
      await $fetch('/api/categories', { method: 'POST', body: { name: name.value } })
    }
    emit('update:open', false)
    emit('saved')
  }
  catch (fetchError) {
    error.value = (fetchError as { statusCode?: number }).statusCode === 409 ? 'Diese Kategorie gibt es schon.' : 'Speichern hat nicht geklappt.'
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
        <DialogTitle>{{ props.category ? 'Kategorie umbenennen' : 'Neue Kategorie' }}</DialogTitle>
      </DialogHeader>
      <form class="space-y-3" @submit.prevent="save">
        <div class="space-y-1.5">
          <Label for="category-name">Name</Label>
          <Input id="category-name" v-model="name" required autofocus />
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
