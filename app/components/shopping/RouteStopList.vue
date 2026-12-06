<script setup lang="ts">
import type { Unit } from '#shared/utils/quickInput'
import { CircleHelp } from '@lucide/vue'
import { formatQuantity } from '#shared/utils/quickInput'

interface EntryRow { id: number, productName: string, quantity: number, unit: Unit | null }
interface StopRow { number: number, label: string, entries: EntryRow[] }

const props = defineProps<{ stops: StopRow[], unknown: EntryRow[] }>()
</script>

<template>
  <div class="space-y-5">
    <div v-for="stop in props.stops" :key="stop.number" class="space-y-1">
      <div class="flex items-center gap-2 px-2 text-small text-muted-foreground">
        <span class="flex size-5 shrink-0 items-center justify-center rounded-full bg-tool text-[11px] font-semibold text-on-accent">
          {{ stop.number }}
        </span>
        {{ stop.label }}
      </div>
      <ul class="divide-y rounded-md border">
        <li v-for="entryRow in stop.entries" :key="entryRow.id" class="flex items-center gap-2 px-3 py-2 text-body">
          <span v-if="formatQuantity(entryRow.quantity, entryRow.unit)" class="text-muted-foreground">
            {{ formatQuantity(entryRow.quantity, entryRow.unit) }}
          </span>
          {{ entryRow.productName }}
        </li>
      </ul>
    </div>

    <div v-if="props.unknown.length > 0" class="space-y-1">
      <div class="flex items-center gap-2 px-2 text-small text-muted-foreground">
        <CircleHelp class="size-4" />
        Ort unbekannt
      </div>
      <ul class="divide-y rounded-md border">
        <li v-for="entryRow in props.unknown" :key="entryRow.id" class="flex items-center gap-2 px-3 py-2 text-body">
          <span v-if="formatQuantity(entryRow.quantity, entryRow.unit)" class="text-muted-foreground">
            {{ formatQuantity(entryRow.quantity, entryRow.unit) }}
          </span>
          {{ entryRow.productName }}
        </li>
      </ul>
    </div>
  </div>
</template>
