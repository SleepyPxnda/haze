<script setup lang="ts">
import { useElementSize } from '@vueuse/core'
import AppHeader from '~/components/AppHeader.vue'
import AppNavigation from '~/components/AppNavigation.vue'
import OfflineBar from '~/components/OfflineBar.vue'
import UpdatePrompt from '~/components/UpdatePrompt.vue'
import { Toaster } from '~/components/ui/sonner'

const barStack = useTemplateRef('barStack')
const { height: barStackHeight } = useElementSize(barStack)
const barSpacerHeight = computed(() => barStackHeight.value > 0 ? `calc(${barStackHeight.value}px + 1rem)` : '0px')
</script>

<template>
  <div class="flex min-h-screen flex-col bg-background">
    <AppHeader />
    <main class="flex flex-1 flex-col pb-16 md:pb-0">
      <slot />
      <div aria-hidden="true" class="shrink-0" :style="{ height: barSpacerHeight }" />
    </main>
    <div id="haze-bar-stack" ref="barStack" class="pointer-events-none fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 flex flex-col md:bottom-[calc(1rem+env(safe-area-inset-bottom))] md:mx-auto md:max-w-2xl md:gap-2 md:px-4" />
    <AppNavigation variant="bottom" class="fixed inset-x-0 bottom-0 md:hidden" />
    <ClientOnly>
      <OfflineBar />
      <UpdatePrompt />
    </ClientOnly>
    <Toaster theme="dark" rich-colors position="top-center" />
  </div>
</template>
