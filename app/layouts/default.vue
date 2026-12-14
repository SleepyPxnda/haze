<script setup lang="ts">
import AppHeader from '~/components/AppHeader.vue'
import AppNavigation from '~/components/AppNavigation.vue'
import OfflineBar from '~/components/OfflineBar.vue'
import UpdatePrompt from '~/components/UpdatePrompt.vue'
import { Toaster } from '~/components/ui/sonner'
</script>

<template>
  <div class="flex min-h-screen flex-col bg-background">
    <AppHeader />
    <main class="flex flex-1 flex-col pb-16 md:pb-0">
      <slot />
    </main>
    <div id="haze-bar-stack" class="pointer-events-none fixed inset-x-0 bottom-16 z-40 flex flex-col md:bottom-0 md:mx-auto md:max-w-2xl md:px-4 md:pb-4" />
    <AppNavigation variant="bottom" class="fixed inset-x-0 bottom-0 md:hidden" />
    <ClientOnly>
      <OfflineBar />
      <UpdatePrompt />
    </ClientOnly>
    <Toaster theme="dark" rich-colors position="top-center" />
  </div>
</template>
