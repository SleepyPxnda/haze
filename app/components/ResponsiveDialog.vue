<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import { X } from '@lucide/vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '~/components/ui/dialog'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '~/components/ui/sheet'

const props = defineProps<{ open: boolean, title: string, description?: string }>()
const emit = defineEmits<{ 'update:open': [boolean], 'open-auto-focus': [Event] }>()

const isDesktop = useMediaQuery('(min-width: 768px)')

function close() {
  emit('update:open', false)
}
</script>

<template>
  <Sheet v-if="!isDesktop" :open="props.open" @update:open="emit('update:open', $event)">
    <SheetContent side="bottom" :show-close-button="false" class="flex max-h-[90vh] flex-col gap-0 overflow-hidden rounded-t-xl p-0 pb-[env(safe-area-inset-bottom)]" @open-auto-focus="emit('open-auto-focus', $event)">
      <div class="flex items-start justify-between gap-3 border-b p-4">
        <div class="min-w-0 space-y-1">
          <SheetTitle class="text-heading">
            {{ props.title }}
          </SheetTitle>
          <SheetDescription v-if="props.description" class="text-small">
            {{ props.description }}
          </SheetDescription>
        </div>
        <Button variant="ghost" size="icon" class="size-11 shrink-0" aria-label="Schließen" @click="close">
          <X class="size-5" />
        </Button>
      </div>
      <div class="min-h-0 flex-1 overflow-y-auto p-4">
        <slot />
      </div>
      <div v-if="$slots.footer" class="flex shrink-0 gap-2 border-t p-4">
        <slot name="footer" />
      </div>
    </SheetContent>
  </Sheet>
  <Dialog v-else :open="props.open" @update:open="emit('update:open', $event)">
    <DialogContent :show-close-button="false" class="flex max-h-[90vh] w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-md" @open-auto-focus="emit('open-auto-focus', $event)">
      <div class="flex items-start justify-between gap-3 border-b p-4">
        <div class="min-w-0 space-y-1">
          <DialogTitle class="text-heading">
            {{ props.title }}
          </DialogTitle>
          <DialogDescription v-if="props.description" class="text-small">
            {{ props.description }}
          </DialogDescription>
        </div>
        <Button variant="ghost" size="icon" class="size-11 shrink-0" aria-label="Schließen" @click="close">
          <X class="size-5" />
        </Button>
      </div>
      <div class="min-h-0 flex-1 overflow-y-auto p-4">
        <slot />
      </div>
      <div v-if="$slots.footer" class="flex shrink-0 gap-2 border-t p-4">
        <slot name="footer" />
      </div>
    </DialogContent>
  </Dialog>
</template>
