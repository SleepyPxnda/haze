<script setup lang="ts">
import { Info, RefreshCw } from '@lucide/vue'
import { Button } from '~/components/ui/button'

const { $pwa } = useNuxtApp()

const needRefresh = computed(() => $pwa?.needRefresh ?? false)

function reload() {
  $pwa?.updateServiceWorker(true)
}
</script>

<template>
  <Teleport v-if="needRefresh" to="#haze-bar-stack">
    <div role="status" class="pointer-events-auto order-first flex items-center justify-between gap-3 border-t border-line bg-surface-raised px-4 py-3 md:rounded-md md:border">
      <div class="flex min-w-0 items-center gap-2 text-body">
        <Info class="size-5 shrink-0 text-info" aria-hidden="true" />
        <span class="min-w-0 break-words">Neue Version – neu laden</span>
      </div>
      <Button size="sm" class="h-11 md:h-7" @click="reload">
        <RefreshCw class="size-4" />
        Neu laden
      </Button>
    </div>
  </Teleport>
</template>
