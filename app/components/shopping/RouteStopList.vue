<script setup lang="ts">
import type { Unit } from '#shared/utils/quickInput'
import { CircleCheck, CircleHelp, MapPinned, MapPinOff, Navigation, SkipForward, Undo2 } from '@lucide/vue'
import type { ShelfColor } from '#shared/utils/shelfColors'
import { formatQuantity } from '#shared/utils/quickInput'
import ProductTile from '~/components/products/ProductTile.vue'
import { Button } from '~/components/ui/button'
import { Checkbox } from '~/components/ui/checkbox'

interface EntryRow { id: number, productId: number, productName: string, icon?: string | null, shelfColor: ShelfColor | null, quantity: number, unit: Unit | null, checked: boolean, skippedToday: boolean }
interface UnavailableEntryRow extends EntryRow { availabilityNote: string }
type StopState = 'done' | 'skipped' | 'next' | 'open'
type GroupKind = 'stop' | 'unknown' | 'skipped' | 'unavailable-here'
interface StopRow { number: number, label: string, state: StopState, entries: EntryRow[] }
interface Group { key: string, kind: GroupKind, number: number | null, label: string, state: StopState, entries: EntryRow[] }

const props = defineProps<{ stops: StopRow[], unknown: EntryRow[], skipped: EntryRow[], unavailableHere: UnavailableEntryRow[], hasChecked: boolean, isOnline: boolean }>()
const emit = defineEmits<{ toggle: [EntryRow], relocate: [EntryRow], 'toggle-skip': [EntryRow], 'clear-checked': [] }>()

const groups = computed<Group[]>(() => [
  ...props.stops.map(stop => ({ key: `stop-${stop.number}`, kind: 'stop' as GroupKind, number: stop.number, label: stop.label, state: stop.state, entries: stop.entries })),
  ...(props.unknown.length > 0 ? [{ key: 'unknown', kind: 'unknown' as GroupKind, number: null, label: 'Ort unbekannt', state: 'open' as StopState, entries: props.unknown }] : []),
  ...(props.skipped.length > 0 ? [{ key: 'skipped', kind: 'skipped' as GroupKind, number: null, label: 'Heute nicht', state: 'open' as StopState, entries: props.skipped }] : []),
  ...(props.unavailableHere.length > 0 ? [{ key: 'unavailable-here', kind: 'unavailable-here' as GroupKind, number: null, label: 'Nicht in diesem Laden', state: 'open' as StopState, entries: props.unavailableHere }] : []),
])

function availabilityNoteFor(entryRow: EntryRow): string | null {
  return 'availabilityNote' in entryRow ? (entryRow as UnavailableEntryRow).availabilityNote : null
}

function headingClass(state: StopState): string {
  if (state === 'next') return 'text-tool font-semibold'
  return 'text-muted-foreground'
}

function badgeClass(state: StopState): string {
  if (state === 'done') return 'bg-line-strong text-on-accent'
  if (state === 'skipped') return 'border border-dashed border-line-strong bg-surface-overlay text-muted-foreground'
  return 'bg-tool text-on-accent'
}
</script>

<template>
  <div class="space-y-5">
    <div v-for="group in groups" :key="group.key" class="space-y-1">
      <div :id="group.state === 'next' ? 'route-next-stop' : undefined" class="flex items-center gap-2 px-2 text-small" :class="headingClass(group.state)">
        <span v-if="group.number !== null" class="flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-mono font-semibold tabular-nums" :class="badgeClass(group.state)">
          {{ group.number }}
        </span>
        <CircleHelp v-else-if="group.kind === 'unknown'" class="size-4 shrink-0" />
        <SkipForward v-else-if="group.kind === 'skipped'" class="size-4 shrink-0" />
        <MapPinOff v-else-if="group.kind === 'unavailable-here'" class="size-4 shrink-0" />
        <span class="min-w-0 break-words">{{ group.label }}</span>
        <span v-if="group.state === 'done'" class="flex shrink-0 items-center gap-1"><CircleCheck class="size-4" />Erledigt</span>
        <span v-else-if="group.state === 'skipped'" class="flex shrink-0 items-center gap-1"><SkipForward class="size-4" />Übersprungen</span>
        <span v-else-if="group.state === 'next'" class="flex shrink-0 items-center gap-1"><Navigation class="size-4" />Als Nächstes</span>
      </div>
      <ul class="divide-y rounded-md border">
        <li v-for="entryRow in group.entries" :key="entryRow.id" class="flex items-center gap-2 px-2 py-1">
          <label v-if="group.kind !== 'unavailable-here'" class="flex size-11 shrink-0 items-center justify-center">
            <Checkbox :model-value="entryRow.checked" class="size-5" :aria-label="`${entryRow.productName} abhaken`" @update:model-value="emit('toggle', entryRow)" />
          </label>
          <MapPinOff v-else class="size-4 shrink-0 text-muted-foreground" />
          <ProductTile :name="entryRow.productName" :icon="entryRow.icon" :shelf-color="entryRow.shelfColor" />
          <span
            class="min-w-0 flex-1 text-body break-words"
            :class="entryRow.checked ? 'text-muted-foreground line-through' : (entryRow.skippedToday ? 'text-muted-foreground' : '')"
          >
            <span v-if="formatQuantity(entryRow.quantity, entryRow.unit)" class="font-mono tabular-nums text-muted-foreground">{{ formatQuantity(entryRow.quantity, entryRow.unit) }}</span>
            {{ entryRow.productName }}
            <span v-if="entryRow.skippedToday" class="ml-1 whitespace-nowrap rounded-full border border-dashed border-line-strong px-2 py-0.5 text-[11px] text-muted-foreground">heute nicht</span>
            <span v-if="availabilityNoteFor(entryRow)" class="block text-small text-muted-foreground">{{ availabilityNoteFor(entryRow) }}</span>
          </span>
          <Button
            v-if="group.kind === 'stop' && !entryRow.checked"
            type="button"
            variant="ghost"
            class="size-11 shrink-0"
            :disabled="!props.isOnline"
            :title="props.isOnline ? undefined : 'Nur online'"
            :class="{ 'disabled:pointer-events-auto disabled:cursor-not-allowed': !props.isOnline }"
            aria-label="Stand woanders"
            @click="emit('relocate', entryRow)"
          >
            <MapPinned class="size-4" />
          </Button>
          <Button
            v-if="group.kind !== 'unavailable-here' && !entryRow.checked"
            type="button"
            variant="ghost"
            class="size-11 shrink-0"
            :aria-label="entryRow.skippedToday ? 'Doch holen' : 'Heute nicht'"
            @click="emit('toggle-skip', entryRow)"
          >
            <Undo2 v-if="entryRow.skippedToday" class="size-4 text-muted-foreground" />
            <SkipForward v-else class="size-4 text-muted-foreground" />
          </Button>
        </li>
      </ul>
    </div>

    <div v-if="props.hasChecked" class="px-2">
      <Button variant="ghost" size="sm" @click="emit('clear-checked')">
        Erledigte entfernen
      </Button>
    </div>
  </div>
</template>
