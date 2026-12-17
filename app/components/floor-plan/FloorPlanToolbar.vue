<script setup lang="ts">
import { BrickWall, DoorOpen, Maximize2, Minus, MapPinned, PanelRightClose, PanelRightOpen, Plus, Redo2, ShoppingCart, Square, Tags, Undo2 } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '~/components/ui/tooltip'

type Tool = 'draw' | 'wall' | 'entrance' | 'checkout' | 'categories' | 'overrides'

const props = defineProps<{ tool: Tool, columns: number, rows: number, canUndo: boolean, canRedo: boolean, zoomPercent: number, panelCollapsed: boolean }>()
const emit = defineEmits<{
  'update:tool': [Tool]
  'resize-grid': [{ columns: number, rows: number }]
  'undo': []
  'redo': []
  'zoom-in': []
  'zoom-out': []
  'zoom-reset': []
  'toggle-panel': []
}>()

const columnsInput = ref(String(props.columns))
const rowsInput = ref(String(props.rows))

watch(() => props.columns, (value) => { columnsInput.value = String(value) })
watch(() => props.rows, (value) => { rowsInput.value = String(value) })

const isMac = computed(() => typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform))
const undoShortcut = computed(() => isMac.value ? '⌘Z' : 'Strg+Z')
const redoShortcut = computed(() => isMac.value ? '⌘⇧Z' : 'Strg+Umschalt+Z')

const tools: { value: Tool, label: string, icon: typeof Square, key: string }[] = [
  { value: 'draw', label: 'Regal zeichnen', icon: Square, key: 'R' },
  { value: 'wall', label: 'Wand zeichnen', icon: BrickWall, key: 'W' },
  { value: 'entrance', label: 'Eingang setzen', icon: DoorOpen, key: 'E' },
  { value: 'checkout', label: 'Kasse setzen', icon: ShoppingCart, key: 'K' },
  { value: 'categories', label: 'Kategorien', icon: Tags, key: 'C' },
  { value: 'overrides', label: 'Ausnahmen', icon: MapPinned, key: 'X' },
]

const gridSizeChanged = computed(() => {
  const columns = Number(columnsInput.value)
  const rows = Number(rowsInput.value)
  return columns !== props.columns || rows !== props.rows
})

const gridSizeValid = computed(() => {
  const columns = Number(columnsInput.value)
  const rows = Number(rowsInput.value)
  return [columns, rows].every(value => Number.isInteger(value) && value >= 5 && value <= 100)
})

const canApplyGridSize = computed(() => gridSizeChanged.value && gridSizeValid.value)

function applyGridSize() {
  if (!gridSizeChanged.value) return
  if (!gridSizeValid.value) {
    toast.error('Spalten und Zeilen müssen zwischen 5 und 100 liegen.')
    return
  }
  emit('resize-grid', { columns: Number(columnsInput.value), rows: Number(rowsInput.value) })
}
</script>

<template>
  <TooltipProvider>
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div class="flex flex-wrap items-center gap-1">
        <Tooltip v-for="toolOption in tools" :key="toolOption.value">
          <TooltipTrigger as-child>
            <Button
              size="sm"
              :variant="props.tool === toolOption.value ? 'default' : 'outline'"
              @click="emit('update:tool', toolOption.value)"
            >
              <component :is="toolOption.icon" class="size-4" />
              {{ toolOption.label }}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{{ toolOption.label }} ({{ toolOption.key }})</TooltipContent>
        </Tooltip>

        <div class="mx-1 h-6 w-px bg-line" />

        <Tooltip>
          <TooltipTrigger as-child>
            <Button size="sm" variant="outline" :disabled="!props.canUndo" aria-label="Rückgängig" @click="emit('undo')">
              <Undo2 class="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Rückgängig ({{ undoShortcut }})</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger as-child>
            <Button size="sm" variant="outline" :disabled="!props.canRedo" aria-label="Wiederholen" @click="emit('redo')">
              <Redo2 class="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Wiederholen ({{ redoShortcut }})</TooltipContent>
        </Tooltip>

        <div class="mx-1 h-6 w-px bg-line" />

        <Tooltip>
          <TooltipTrigger as-child>
            <Button size="sm" variant="outline" aria-label="Verkleinern" @click="emit('zoom-out')">
              <Minus class="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Verkleinern (-)</TooltipContent>
        </Tooltip>
        <span class="w-12 text-center text-small tabular-nums text-muted-foreground">{{ props.zoomPercent }}%</span>
        <Tooltip>
          <TooltipTrigger as-child>
            <Button size="sm" variant="outline" aria-label="Vergrößern" @click="emit('zoom-in')">
              <Plus class="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Vergrößern (+)</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger as-child>
            <Button size="sm" variant="outline" aria-label="Ganzer Plan" @click="emit('zoom-reset')">
              <Maximize2 class="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Ganzer Plan (0)</TooltipContent>
        </Tooltip>

        <div class="mx-1 h-6 w-px bg-line" />

        <Tooltip>
          <TooltipTrigger as-child>
            <Button size="sm" variant="outline" :aria-label="props.panelCollapsed ? 'Seitenleiste einblenden' : 'Seitenleiste ausblenden'" @click="emit('toggle-panel')">
              <component :is="props.panelCollapsed ? PanelRightOpen : PanelRightClose" class="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{{ props.panelCollapsed ? 'Seitenleiste einblenden' : 'Seitenleiste ausblenden' }}</TooltipContent>
        </Tooltip>
      </div>
      <div class="flex items-end gap-2">
        <div class="space-y-1.5">
          <Label for="plan-columns">Spalten</Label>
          <Input id="plan-columns" v-model="columnsInput" type="number" min="5" max="100" class="w-20" @keyup.enter="applyGridSize" />
        </div>
        <div class="space-y-1.5">
          <Label for="plan-rows">Zeilen</Label>
          <Input id="plan-rows" v-model="rowsInput" type="number" min="5" max="100" class="w-20" @keyup.enter="applyGridSize" />
        </div>
        <Button size="sm" variant="outline" :disabled="!canApplyGridSize" @click="applyGridSize">
          Übernehmen
        </Button>
      </div>
    </div>
  </TooltipProvider>
</template>
