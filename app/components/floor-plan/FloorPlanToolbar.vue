<script setup lang="ts">
import { BrickWall, DoorOpen, MapPinned, MousePointer2, ShoppingCart, Square, Tags } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'

type Tool = 'draw' | 'wall' | 'select' | 'entrance' | 'checkout' | 'categories' | 'overrides'

const props = defineProps<{ tool: Tool, columns: number, rows: number }>()
const emit = defineEmits<{ 'update:tool': [Tool], 'resize-grid': [{ columns: number, rows: number }] }>()

const columnsInput = ref(String(props.columns))
const rowsInput = ref(String(props.rows))

watch(() => props.columns, (value) => { columnsInput.value = String(value) })
watch(() => props.rows, (value) => { rowsInput.value = String(value) })

const tools: { value: Tool, label: string, icon: typeof Square }[] = [
  { value: 'select', label: 'Auswählen', icon: MousePointer2 },
  { value: 'draw', label: 'Regal zeichnen', icon: Square },
  { value: 'wall', label: 'Wand zeichnen', icon: BrickWall },
  { value: 'entrance', label: 'Eingang setzen', icon: DoorOpen },
  { value: 'checkout', label: 'Kasse setzen', icon: ShoppingCart },
  { value: 'categories', label: 'Kategorien', icon: Tags },
  { value: 'overrides', label: 'Ausnahmen', icon: MapPinned },
]

function applyGridSize() {
  const columns = Number(columnsInput.value)
  const rows = Number(rowsInput.value)
  if (columns === props.columns && rows === props.rows) return
  if (![columns, rows].every(value => Number.isInteger(value) && value >= 5 && value <= 100)) {
    columnsInput.value = String(props.columns)
    rowsInput.value = String(props.rows)
    toast.error('Spalten und Zeilen müssen zwischen 5 und 100 liegen.')
    return
  }
  emit('resize-grid', { columns, rows })
}
</script>

<template>
  <div class="flex flex-wrap items-end justify-between gap-3">
    <div class="flex flex-wrap gap-1">
      <Button
        v-for="toolOption in tools"
        :key="toolOption.value"
        size="sm"
        :variant="props.tool === toolOption.value ? 'default' : 'outline'"
        @click="emit('update:tool', toolOption.value)"
      >
        <component :is="toolOption.icon" class="size-4" />
        {{ toolOption.label }}
      </Button>
    </div>
    <div class="flex items-end gap-2">
      <div class="space-y-1.5">
        <Label for="plan-columns">Spalten</Label>
        <Input id="plan-columns" v-model="columnsInput" type="number" min="5" max="100" class="w-20" @blur="applyGridSize" />
      </div>
      <div class="space-y-1.5">
        <Label for="plan-rows">Zeilen</Label>
        <Input id="plan-rows" v-model="rowsInput" type="number" min="5" max="100" class="w-20" @blur="applyGridSize" />
      </div>
    </div>
  </div>
</template>
