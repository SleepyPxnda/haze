<script setup lang="ts">
import { CircleAlert, Trash2 } from '@lucide/vue'
import { maxPartsForSide, reachableSides, sectionSides } from '#shared/utils/floorPlan'
import type { FloorPlan, ShelfRectangle, Side } from '#shared/utils/floorPlan'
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

const props = defineProps<{ shelf: ShelfRectangle, plan: FloorPlan }>()
const emit = defineEmits<{ rename: [string], 'set-side-parts': [{ side: Side, parts: number }], delete: [] }>()

const sideLabels: Record<Side, string> = {
  top: 'Oben',
  bottom: 'Unten',
  left: 'Links',
  right: 'Rechts',
}

const name = ref(props.shelf.name)
watch(() => [props.shelf.id, props.shelf.name], () => { name.value = props.shelf.name })

const facingSides = computed(() => sectionSides(props.plan, props.shelf))
const reachableFacingSides = computed(() => reachableSides(props.plan, props.shelf))

function isUnreachable(side: Side): boolean {
  return reachableFacingSides.value !== null && !reachableFacingSides.value.includes(side)
}

function partOptions(side: Side): number[] {
  const length = side === 'top' || side === 'bottom' ? props.shelf.width : props.shelf.height
  return Array.from({ length: maxPartsForSide(length) }, (_, index) => index + 1)
}

function submitRename() {
  const normalized = normalizeName(name.value)
  if (normalized === '' || normalized === props.shelf.name) {
    name.value = props.shelf.name
    return
  }
  emit('rename', normalized)
}

function updateParts(side: Side, value: string) {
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
      <p class="text-small font-medium text-muted-foreground">
        Seite teilen
      </p>
      <div v-for="side in facingSides" :key="side" class="space-y-1.5">
        <div class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
          <Label>{{ sideLabels[side] }}</Label>
          <span v-if="isUnreachable(side)" class="flex items-center gap-1 whitespace-nowrap text-small text-muted-foreground">
            <CircleAlert class="size-4 shrink-0" />
            nicht erreichbar
          </span>
        </div>
        <Select :model-value="String(Math.min(props.shelf.sides[side] ?? 1, partOptions(side).length))" @update:model-value="(value) => updateParts(side, value as string)">
          <SelectTrigger class="w-full" :aria-label="`Seite ${sideLabels[side].toLowerCase()} teilen`">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="parts in partOptions(side)" :key="parts" :value="String(parts)">
              {{ parts === 1 ? 'Nicht geteilt' : `In ${parts} Abschnitte teilen` }}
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
