<script setup lang="ts">
import ResponsiveDialog from '~/components/ResponsiveDialog.vue'
import { Button } from '~/components/ui/button'
import { useAppUpdate } from '~/composables/useAppUpdate'
import { useSyncQueue } from '~/composables/useSyncQueue'

const { open, dismiss, confirmUpdate, start } = useAppUpdate()
const { syncing } = useSyncQueue()

onMounted(() => start())
</script>

<template>
  <ResponsiveDialog :open="open" title="Neue Version verfügbar" @update:open="(value) => !value && dismiss()">
    <p class="text-small text-muted-foreground">
      haze wurde aktualisiert. Deine Liste und wartende Änderungen bleiben erhalten.
    </p>
    <template #footer>
      <Button variant="outline" class="h-11 flex-1" :disabled="syncing" @click="dismiss">
        Später
      </Button>
      <Button class="h-11 flex-1" :disabled="syncing" @click="confirmUpdate">
        {{ syncing ? 'Wird abgeglichen …' : 'Jetzt aktualisieren' }}
      </Button>
    </template>
  </ResponsiveDialog>
</template>
