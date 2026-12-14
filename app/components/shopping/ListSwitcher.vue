<script setup lang="ts">
import { EllipsisVertical } from '@lucide/vue'
import ListDeleteDialog from '~/components/shopping/ListDeleteDialog.vue'
import ListFormDialog from '~/components/shopping/ListFormDialog.vue'
import { Button } from '~/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'
import { useIsOnline } from '~/composables/useIsOnline'

interface ShoppingListOption { id: number, name: string, lastStoreId: number | null, openCount: number }

const newListValue = '__new__'

const props = defineProps<{ lists: ShoppingListOption[], modelValue: number | null, entryCount: number }>()
const emit = defineEmits<{ 'update:modelValue': [number], 'changed': [] }>()

const isOnline = useIsOnline()

const formOpen = ref(false)
const editingList = ref<ShoppingListOption | null>(null)
const deletingList = ref<{ id: number, name: string, entryCount: number } | null>(null)

const currentList = computed(() => props.lists.find(list => list.id === props.modelValue) ?? null)
const deleteDisabled = computed(() => props.lists.length <= 1)

const selectValue = computed<string | undefined>({
  get: () => props.modelValue === null ? undefined : String(props.modelValue),
  set: (value) => {
    if (value === undefined) return
    if (value === newListValue) {
      openCreate()
      return
    }
    emit('update:modelValue', Number(value))
  },
})

function openCreate() {
  editingList.value = null
  formOpen.value = true
}

function openRename() {
  if (!currentList.value) return
  editingList.value = currentList.value
  formOpen.value = true
}

function openDelete() {
  if (!currentList.value || deleteDisabled.value) return
  deletingList.value = { id: currentList.value.id, name: currentList.value.name, entryCount: props.entryCount }
}

function handleSaved(saved: ShoppingListOption) {
  const wasCreate = editingList.value === null
  emit('changed')
  if (wasCreate) emit('update:modelValue', saved.id)
}
</script>

<template>
  <div class="flex items-center gap-2">
    <Select :model-value="selectValue" @update:model-value="selectValue = $event as string">
      <SelectTrigger class="flex-1" aria-label="Einkaufsliste">
        <SelectValue placeholder="Liste wählen">
          {{ currentList?.name }}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem v-for="list in props.lists" :key="list.id" :value="String(list.id)">
          {{ list.name }} · <span class="font-mono tabular-nums">{{ list.openCount }}</span>
        </SelectItem>
        <SelectItem :value="newListValue" :disabled="!isOnline">
          Neue Liste<span v-if="!isOnline" class="text-muted-foreground"> · Nur online</span>
        </SelectItem>
      </SelectContent>
    </Select>
    <DropdownMenu>
      <DropdownMenuTrigger as-child>
        <Button variant="outline" size="icon" class="size-11 shrink-0" aria-label="Liste bearbeiten">
          <EllipsisVertical class="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem :disabled="!isOnline" class="flex-col items-start gap-0.5" @select="openRename">
          <span>Umbenennen</span>
          <span v-if="!isOnline" class="text-small text-muted-foreground">Nur online</span>
        </DropdownMenuItem>
        <DropdownMenuItem v-if="deleteDisabled" disabled class="flex-col items-start gap-0.5">
          <span>Löschen</span>
          <span class="text-small text-muted-foreground">Eine Liste bleibt immer.</span>
        </DropdownMenuItem>
        <DropdownMenuItem v-else variant="destructive" :disabled="!isOnline" class="flex-col items-start gap-0.5" @select="openDelete">
          <span>Löschen</span>
          <span v-if="!isOnline" class="text-small text-muted-foreground">Nur online</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>

    <ListFormDialog v-model:open="formOpen" :list="editingList" @saved="handleSaved" />
    <ListDeleteDialog
      :list="deletingList"
      @close="deletingList = null"
      @deleted="emit('changed')"
    />
  </div>
</template>
