<script setup lang="ts">
import type { Unit } from '#shared/utils/quickInput'
import { CircleHelp } from '@lucide/vue'
import { formatQuantity } from '#shared/utils/quickInput'

interface EntryRow { id: number, productName: string, quantity: number, unit: Unit | null }
interface StopRow { number: number, label: string, entries: EntryRow[] }
interface Group { key: string, number: number | null, label: string, entries: EntryRow[] }

const props = defineProps<{ stops: StopRow[], unknown: EntryRow[] }>()

const groups = computed<Group[]>(() => [
  ...props.stops.map(stop => ({ key: `stop-${stop.number}`, number: stop.number, label: stop.label, entries: stop.entries })),
  ...(props.unknown.length > 0 ? [{ key: 'unknown', number: null, label: 'Ort unbekannt', entries: props.unknown }] : []),
])
</script>

<template>
  <div class="space-y-5">
    <div v-for="group in groups" :key="group.key" class="space-y-1">
      <div class="flex items-center gap-2 px-2 text-small text-muted-foreground">
        <span v-if="group.number !== null" class="flex size-5 shrink-0 items-center justify-center rounded-full bg-tool text-[11px] font-semibold text-on-accent">
          {{ group.number }}
        </span>
        <CircleHelp v-else class="size-4 shrink-0" />
        <span class="min-w-0 break-words">{{ group.label }}</span>
      </div>
      <ul class="divide-y rounded-md border">
        <li v-for="entryRow in group.entries" :key="entryRow.id" class="px-3 py-2 text-body break-words">
          <span v-if="formatQuantity(entryRow.quantity, entryRow.unit)" class="text-muted-foreground">{{ formatQuantity(entryRow.quantity, entryRow.unit) }}</span>
          {{ entryRow.productName }}
        </li>
      </ul>
    </div>
  </div>
</template>
