<script setup lang="ts">
import AppHeader from '~/components/AppHeader.vue'
import AppNavigation from '~/components/AppNavigation.vue'
import { Toaster } from '~/components/ui/sonner'
</script>

<template>
  <div class="flex min-h-screen flex-col bg-background">
    <AppHeader />
    <main class="flex flex-1 flex-col pb-16 md:pb-0">
      <slot />
    </main>
    <AppNavigation variant="bottom" class="fixed inset-x-0 bottom-0 md:hidden" />
    <Toaster theme="dark" rich-colors position="top-center" />
  </div>
</template>
