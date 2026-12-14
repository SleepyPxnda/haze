<script setup lang="ts">
import { useOnline } from '@vueuse/core'
import { WifiOff } from '@lucide/vue'
import { useBarStack } from '~/composables/useBarStack'
import { useSyncQueue } from '~/composables/useSyncQueue'

const isOnline = useOnline()
const { pendingCount, syncing, start } = useSyncQueue()
const { register, unregister } = useBarStack()

const visible = computed(() => !isOnline.value || syncing.value)

const title = computed(() => {
  if (syncing.value) return 'Wird abgeglichen …'
  if (pendingCount.value === 0) return 'Offline'
  return pendingCount.value === 1 ? 'Offline – 1 Änderung wartet' : `Offline – ${pendingCount.value} Änderungen warten`
})

watch(visible, (value) => {
  if (value) register('offline')
  else unregister('offline')
}, { immediate: true })

onMounted(() => start())
onBeforeUnmount(() => unregister('offline'))
</script>

<template>
  <Teleport v-if="visible" to="#haze-bar-stack">
    <div role="status" class="pointer-events-auto flex items-center gap-2 border-t border-line bg-surface-raised px-4 py-3 text-body md:rounded-md md:border">
      <WifiOff class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span>{{ title }}</span>
    </div>
  </Teleport>
</template>
