<script setup lang="ts">
import { Copy, RotateCw, Trash2 } from '@lucide/vue'
import { Button } from '~/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '~/components/ui/tooltip'

const props = defineProps<{ count: number, canRotate: boolean, top: number, left: number, hidden: boolean }>()
const emit = defineEmits<{ duplicate: [], rotate: [], delete: [] }>()
</script>

<template>
  <TooltipProvider>
    <div
      v-show="!props.hidden"
      class="absolute z-10 flex items-center gap-1 rounded-md border border-line bg-popover px-1.5 py-1 text-popover-foreground"
      :style="{ top: `${props.top}px`, left: `${props.left}px` }"
      @pointerdown.stop
    >
      <span v-if="props.count > 1" class="px-1.5 text-small tabular-nums text-muted-foreground">{{ props.count }}</span>
      <Tooltip>
        <TooltipTrigger as-child>
          <Button variant="ghost" size="icon" class="size-8" aria-label="Duplizieren" @click="emit('duplicate')">
            <Copy class="size-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Duplizieren (Strg+D)</TooltipContent>
      </Tooltip>
      <Tooltip v-if="props.canRotate">
        <TooltipTrigger as-child>
          <Button variant="ghost" size="icon" class="size-8" aria-label="Drehen" @click="emit('rotate')">
            <RotateCw class="size-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Drehen (Q)</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger as-child>
          <Button variant="ghost" size="icon" class="size-8 text-danger" aria-label="Löschen" @click="emit('delete')">
            <Trash2 class="size-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Löschen (Entf)</TooltipContent>
      </Tooltip>
    </div>
  </TooltipProvider>
</template>
