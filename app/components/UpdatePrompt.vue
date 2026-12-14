<script setup lang="ts">
import ResponsiveDialog from '~/components/ResponsiveDialog.vue'
import { Button } from '~/components/ui/button'
import { useAppUpdate } from '~/composables/useAppUpdate'

const { open, updating, syncing, dismiss, confirmUpdate, start } = useAppUpdate()

onMounted(() => start())
</script>

<template>
  <ResponsiveDialog :open="open" title="Neue Version verfügbar" @update:open="(value) => !value && dismiss()">
    <p class="text-small text-muted-foreground">
      haze wurde aktualisiert. Deine Liste und wartende Änderungen bleiben erhalten.
    </p>
    <template #footer>
      <Button variant="outline" class="h-11 flex-1" :disabled="updating" @click="dismiss">
        Später
      </Button>
      <Button class="h-11 flex-1" :disabled="updating" @click="confirmUpdate">
        {{ updating && syncing ? 'Wird abgeglichen …' : 'Jetzt aktualisieren' }}
      </Button>
    </template>
  </ResponsiveDialog>
</template>
