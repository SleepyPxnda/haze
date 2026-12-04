<script setup lang="ts">
import { Trash2 } from '@lucide/vue'
import { Button } from '~/components/ui/button'

const emit = defineEmits<{ delete: [] }>()
</script>

<template>
  <div class="space-y-4 rounded-md border border-line p-4">
    <p class="text-small text-muted-foreground">
      Wand
    </p>
    <Button variant="outline" size="sm" class="text-danger" @click="emit('delete')">
      <Trash2 class="size-4" />
      Wand löschen
    </Button>
  </div>
</template>
