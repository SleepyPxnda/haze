<script setup lang="ts">
import { useOnline } from '@vueuse/core'
import { RefreshCw, WifiOff } from '@lucide/vue'
import { useSyncQueue } from '~/composables/useSyncQueue'

const isOnline = useOnline()
const { pendingCount, syncing, start } = useSyncQueue()

const visible = computed(() => !isOnline.value || syncing.value || pendingCount.value > 0)

const title = computed(() => {
  if (isOnline.value) return 'Wird abgeglichen …'
  if (pendingCount.value === 0) return 'Offline'
  return pendingCount.value === 1 ? 'Offline – 1 Änderung wartet' : `Offline – ${pendingCount.value} Änderungen warten`
})

onMounted(() => start())
</script>

<template>
  <Teleport v-if="visible" to="#haze-bar-stack">
    <div role="status" class="pointer-events-auto order-first flex items-center gap-2 border-t border-line bg-surface-raised px-4 py-3 text-body md:rounded-md md:border">
      <component :is="isOnline ? RefreshCw : WifiOff" class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span>{{ title }}</span>
    </div>
  </Teleport>
</template>
