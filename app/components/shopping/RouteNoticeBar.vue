<script setup lang="ts">
import { CircleCheck, Info } from '@lucide/vue'

const props = defineProps<{ state: 'info' | 'success', title: string }>()
</script>

<template>
  <ClientOnly>
    <Teleport to="#haze-bar-stack">
      <div role="status" class="pointer-events-auto flex items-center justify-between gap-3 border-t border-line bg-surface-raised px-4 py-3 md:rounded-md md:border">
        <div class="flex min-w-0 items-center gap-2 text-body">
          <component :is="props.state === 'success' ? CircleCheck : Info" class="size-5 shrink-0" :class="props.state === 'success' ? 'text-success' : 'text-info'" aria-hidden="true" />
          <span class="min-w-0 break-words">{{ props.title }}</span>
        </div>
        <slot name="actions" />
      </div>
    </Teleport>
  </ClientOnly>
</template>
