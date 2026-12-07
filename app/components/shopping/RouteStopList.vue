<script setup lang="ts">
import type { Unit } from '#shared/utils/quickInput'
import { CircleCheck, CircleHelp, Navigation } from '@lucide/vue'
import { formatQuantity } from '#shared/utils/quickInput'
import { Button } from '~/components/ui/button'
import { Checkbox } from '~/components/ui/checkbox'

interface EntryRow { id: number, productId: number, productName: string, quantity: number, unit: Unit | null, checked: boolean }
type StopState = 'done' | 'next' | 'open'
interface StopRow { number: number, label: string, state: StopState, entries: EntryRow[] }
interface Group { key: string, number: number | null, label: string, state: StopState, entries: EntryRow[] }

const props = defineProps<{ stops: StopRow[], unknown: EntryRow[], hasChecked: boolean }>()
const emit = defineEmits<{ toggle: [EntryRow], 'clear-checked': [] }>()

const groups = computed<Group[]>(() => [
  ...props.stops.map(stop => ({ key: `stop-${stop.number}`, number: stop.number, label: stop.label, state: stop.state, entries: stop.entries })),
  ...(props.unknown.length > 0 ? [{ key: 'unknown', number: null, label: 'Ort unbekannt', state: 'open' as StopState, entries: props.unknown }] : []),
])

function headingClass(state: StopState): string {
  if (state === 'done') return 'text-muted-foreground'
  if (state === 'next') return 'text-tool font-semibold'
  return 'text-muted-foreground'
}
</script>

<template>
  <div class="space-y-5">
    <div v-for="group in groups" :key="group.key" class="space-y-1">
      <div :id="group.state === 'next' ? 'route-next-stop' : undefined" class="flex items-center gap-2 px-2 text-small" :class="headingClass(group.state)">
        <CircleCheck v-if="group.state === 'done'" class="size-4 shrink-0" />
        <Navigation v-else-if="group.state === 'next'" class="size-4 shrink-0" />
        <span v-else-if="group.number !== null" class="flex size-5 shrink-0 items-center justify-center rounded-full bg-tool text-[11px] font-semibold text-on-accent">
          {{ group.number }}
        </span>
        <CircleHelp v-else class="size-4 shrink-0" />
        <span class="min-w-0 break-words">{{ group.label }}</span>
        <span v-if="group.state === 'done'">· Erledigt</span>
        <span v-else-if="group.state === 'next'">· Als Nächstes</span>
      </div>
      <ul class="divide-y rounded-md border">
        <li v-for="entryRow in group.entries" :key="entryRow.id" class="flex items-center gap-2 px-2 py-1">
          <label class="flex size-11 shrink-0 items-center justify-center">
            <Checkbox :model-value="entryRow.checked" class="size-5" @update:model-value="emit('toggle', entryRow)" />
          </label>
          <span
            class="min-w-0 flex-1 text-body break-words"
            :class="entryRow.checked ? 'text-muted-foreground line-through' : ''"
          >
            <span v-if="formatQuantity(entryRow.quantity, entryRow.unit)" class="text-muted-foreground">{{ formatQuantity(entryRow.quantity, entryRow.unit) }}</span>
            {{ entryRow.productName }}
          </span>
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
