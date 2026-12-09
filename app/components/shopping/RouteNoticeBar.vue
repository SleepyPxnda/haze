<script setup lang="ts">
import { CircleCheck, Info } from '@lucide/vue'

defineProps<{ state: 'info' | 'success', title: string }>()
</script>

<template>
  <div class="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 md:bottom-[calc(1rem+env(safe-area-inset-bottom))] md:flex md:justify-center">
    <div class="flex items-center justify-between gap-3 border-t border-line bg-surface-raised px-4 py-3 md:mx-auto md:w-full md:max-w-2xl md:rounded-md md:border">
      <div class="flex min-w-0 items-center gap-2 text-body">
        <component :is="state === 'success' ? CircleCheck : Info" class="size-5 shrink-0" />
        <span class="min-w-0 break-words">{{ title }}</span>
      </div>
      <slot name="actions" />
    </div>
  </div>
</template>
