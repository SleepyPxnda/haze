<script setup lang="ts">
import type { ShrinkImpact } from '#shared/utils/floorPlan'
import { shrinkImpactMessage } from '#shared/utils/floorPlan'
import ResponsiveDialog from '~/components/ResponsiveDialog.vue'
import { Button } from '~/components/ui/button'

const props = defineProps<{ open: boolean, impact: ShrinkImpact | null }>()
const emit = defineEmits<{ 'update:open': [boolean], confirm: [], cancel: [] }>()

const message = computed(() => props.impact ? shrinkImpactMessage(props.impact) : null)

function cancel() {
  emit('cancel')
  emit('update:open', false)
}

function confirm() {
  emit('confirm')
  emit('update:open', false)
}
</script>

<template>
  <ResponsiveDialog :open="props.open" title="Raster verkleinern?" @update:open="(value) => !value && cancel()">
    <p class="text-small text-muted-foreground">
      {{ message }}
    </p>
    <template #footer>
      <Button variant="outline" class="flex-1" @click="cancel">
        Abbrechen
      </Button>
      <Button variant="destructive" class="flex-1" @click="confirm">
        Verkleinern
      </Button>
    </template>
  </ResponsiveDialog>
</template>
