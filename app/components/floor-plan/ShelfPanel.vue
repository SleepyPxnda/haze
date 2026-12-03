<script setup lang="ts">
import { Trash2 } from '@lucide/vue'
import { sectionSides } from '#shared/utils/floorPlan'
import { normalizeName } from '#shared/utils/names'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '~/components/ui/alert-dialog'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'

interface Point { x: number, y: number }
interface ShelfRect { id: number, name: string, x: number, y: number, width: number, height: number, sides: Partial<Record<'top' | 'bottom' | 'left' | 'right', number>> }
interface PlanData { columns: number, rows: number, entrance: Point | null, checkout: Point | null, shelves: ShelfRect[] }

const props = defineProps<{ shelf: ShelfRect, plan: PlanData }>()
const emit = defineEmits<{ rename: [string], 'set-side-parts': [{ side: 'top' | 'bottom' | 'left' | 'right', parts: number }], delete: [] }>()

const sideLabels: Record<'top' | 'bottom' | 'left' | 'right', string> = {
  top: 'Oben',
  bottom: 'Unten',
  left: 'Links',
  right: 'Rechts',
}

const name = ref(props.shelf.name)
watch(() => props.shelf, (shelf) => { name.value = shelf.name }, { immediate: true })

const facingSides = computed(() => sectionSides(props.plan, props.shelf))

function submitRename() {
  const normalized = normalizeName(name.value)
  if (normalized === '' || normalized === props.shelf.name) {
    name.value = props.shelf.name
    return
  }
  emit('rename', normalized)
}

function updateParts(side: 'top' | 'bottom' | 'left' | 'right', value: string) {
  emit('set-side-parts', { side, parts: Number(value) })
}
</script>

<template>
  <div class="space-y-4 rounded-md border border-line p-4">
    <div class="space-y-1.5">
      <Label for="shelf-name">Name</Label>
      <Input id="shelf-name" v-model="name" @blur="submitRename" @keyup.enter="submitRename" />
    </div>

    <div v-if="facingSides.length > 0" class="space-y-3">
      <div v-for="side in facingSides" :key="side" class="flex items-center justify-between gap-3">
        <Label>{{ sideLabels[side] }}</Label>
        <Select :model-value="String(props.shelf.sides[side] ?? 1)" @update:model-value="(value) => updateParts(side, value as string)">
          <SelectTrigger class="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="parts in [1, 2, 3, 4]" :key="parts" :value="String(parts)">
              {{ parts }} Teil{{ parts > 1 ? 'e' : '' }}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
    <p v-else class="text-small text-muted-foreground">
      Dieses Regal grenzt an keinen Gang.
    </p>

    <AlertDialog>
      <AlertDialogTrigger as-child>
        <Button variant="outline" size="sm" class="text-danger">
          <Trash2 class="size-4" />
          Regal löschen
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Regal löschen?</AlertDialogTitle>
          <AlertDialogDescription>„{{ props.shelf.name }}“ wird gelöscht.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Abbrechen</AlertDialogCancel>
          <AlertDialogAction @click="emit('delete')">
            Löschen
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>
