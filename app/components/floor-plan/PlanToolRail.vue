<script setup lang="ts">
import { BrickWall, DoorOpen, Hand, MousePointer2, Package, Redo2, ShoppingCart, Square, Undo2 } from '@lucide/vue'
import { Button } from '~/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '~/components/ui/tooltip'

type Tool = 'select' | 'draw' | 'wall' | 'entrance' | 'checkout' | 'products' | 'hand'

const props = defineProps<{ tool: Tool, canUndo: boolean, canRedo: boolean }>()
const emit = defineEmits<{ 'update:tool': [Tool], 'undo': [], 'redo': [] }>()

const isMac = computed(() => typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform))
const undoShortcut = computed(() => isMac.value ? '⌘Z' : 'Strg+Z')
const redoShortcut = computed(() => isMac.value ? '⌘⇧Z' : 'Strg+Umschalt+Z')

const tools: { value: Tool, label: string, icon: typeof Square, key: string }[] = [
  { value: 'select', label: 'Auswählen', icon: MousePointer2, key: 'V' },
  { value: 'draw', label: 'Regal', icon: Square, key: 'R' },
  { value: 'wall', label: 'Wand', icon: BrickWall, key: 'W' },
  { value: 'entrance', label: 'Eingang', icon: DoorOpen, key: 'E' },
  { value: 'checkout', label: 'Kasse', icon: ShoppingCart, key: 'K' },
  { value: 'products', label: 'Produkte', icon: Package, key: 'P' },
  { value: 'hand', label: 'Hand', icon: Hand, key: 'H' },
]
</script>

<template>
  <nav class="flex w-[52px] shrink-0 flex-col items-center gap-1 border-r border-line bg-surface-raised py-2" aria-label="Werkzeuge">
    <TooltipProvider>
      <Tooltip v-for="toolOption in tools" :key="toolOption.value">
        <TooltipTrigger as-child>
          <Button
            size="icon"
            variant="ghost"
            class="size-10"
            :class="props.tool === toolOption.value ? 'bg-tool-subtle text-tool hover:bg-tool-subtle hover:text-tool' : ''"
            :aria-pressed="props.tool === toolOption.value"
            :aria-label="toolOption.label"
            @click="emit('update:tool', toolOption.value)"
          >
            <component :is="toolOption.icon" class="size-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="right">{{ toolOption.label }} ({{ toolOption.key }})</TooltipContent>
      </Tooltip>

      <div class="my-1 h-px w-7 bg-line" />

      <Tooltip>
        <TooltipTrigger as-child>
          <Button size="icon" variant="ghost" class="size-10" :disabled="!props.canUndo" aria-label="Rückgängig" @click="emit('undo')">
            <Undo2 class="size-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="right">Rückgängig ({{ undoShortcut }})</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger as-child>
          <Button size="icon" variant="ghost" class="size-10" :disabled="!props.canRedo" aria-label="Wiederholen" @click="emit('redo')">
            <Redo2 class="size-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="right">Wiederholen ({{ redoShortcut }})</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  </nav>
</template>
