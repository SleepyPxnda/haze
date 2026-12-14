<script setup lang="ts">
import { RefreshCw } from '@lucide/vue'
import { Button } from '~/components/ui/button'
import { useBarStack } from '~/composables/useBarStack'

const needRefresh = ref(false)
const updateServiceWorker = ref<(() => Promise<void>) | null>(null)
const { register, unregister } = useBarStack()

onMounted(async () => {
  if (import.meta.server) return
  const { useRegisterSW } = await import('virtual:pwa-register/vue')
  const registration = useRegisterSW({ immediate: true })
  needRefresh.value = registration.needRefresh.value
  watch(registration.needRefresh, (value) => {
    needRefresh.value = value
  })
  updateServiceWorker.value = registration.updateServiceWorker
})

watch(needRefresh, (value) => {
  if (value) register('update')
  else unregister('update')
}, { immediate: true })

onBeforeUnmount(() => unregister('update'))

function reload() {
  updateServiceWorker.value?.()
}
</script>

<template>
  <Teleport v-if="needRefresh" to="#haze-bar-stack">
    <div role="status" class="pointer-events-auto flex items-center justify-between gap-3 border-t border-line bg-surface-raised px-4 py-3 text-body md:rounded-md md:border">
      <span>Neue Version – neu laden</span>
      <Button size="sm" @click="reload">
        <RefreshCw class="size-4" />
        Neu laden
      </Button>
    </div>
  </Teleport>
</template>
