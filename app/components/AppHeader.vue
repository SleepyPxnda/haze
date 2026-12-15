<script setup lang="ts">
import { LogOut, Moon, RefreshCw, Sun } from '@lucide/vue'
import AppNavigation from '~/components/AppNavigation.vue'
import Lockup from '~/components/cp/Lockup.vue'
import { Button } from '~/components/ui/button'
import { useAppUpdate } from '~/composables/useAppUpdate'

const colorMode = useColorMode()
const { fetch: refreshSession } = useUserSession()
const router = useRouter()
const { needRefresh, open: updateOpen, reopen: reopenUpdate } = useAppUpdate()
const showUpdateIcon = computed(() => needRefresh.value && !updateOpen.value)
const appVersion = useRuntimeConfig().public.appVersion

function toggleTheme() {
  colorMode.preference = colorMode.value === 'dark' ? 'light' : 'dark'
}

async function logout() {
  await $fetch('/api/auth/logout', { method: 'POST' })
  await refreshSession()
  await router.push('/login')
}
</script>

<template>
  <header class="flex items-center justify-between gap-3 border-b bg-surface-raised px-4 py-3">
    <div class="flex items-center gap-4">
      <Lockup />
      <AppNavigation class="hidden md:flex" />
    </div>
    <div class="flex items-center gap-1">
      <span class="hidden text-small font-mono whitespace-nowrap text-muted-foreground" :class="showUpdateIcon ? 'sm:inline' : 'min-[360px]:inline'">haze {{ appVersion }}</span>
      <Button v-if="showUpdateIcon" variant="ghost" size="icon" class="size-11 md:size-8" aria-label="Update verfügbar" @click="reopenUpdate">
        <RefreshCw class="size-4" />
      </Button>
      <Button variant="ghost" size="icon" class="size-11 md:size-8" aria-label="Theme wechseln" @click="toggleTheme">
        <Sun v-if="colorMode.value === 'dark'" class="size-4" />
        <Moon v-else class="size-4" />
      </Button>
      <Button variant="ghost" size="sm" class="h-11 md:h-7" @click="logout">
        <LogOut class="size-4" />
        Abmelden
      </Button>
    </div>
  </header>
</template>
