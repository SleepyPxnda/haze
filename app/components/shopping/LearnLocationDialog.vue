<script setup lang="ts">
import type { Side } from '#shared/utils/floorPlan'
import ResponsiveDialog from '~/components/ResponsiveDialog.vue'
import ZoomablePlan from '~/components/floor-plan/ZoomablePlan.vue'
import { Button } from '~/components/ui/button'

interface PlanData {
  id: number
  name: string
  columns: number
  rows: number
  entrance: { x: number, y: number } | null
  checkout: { x: number, y: number } | null
  shelves: { id: number, name: string, x: number, y: number, width: number, height: number, sides: Partial<Record<Side, number>> }[]
  walls: { id: number, x: number, y: number, width: number, height: number }[]
}

const props = defineProps<{
  open: boolean
  plan: PlanData
  productName: string
  previousSectionLabel: string | null
  chosenSection: { shelfId: number, side: Side, part: number } | null
  chosenSectionLabel: string | null
  saving: boolean
}>()
const emit = defineEmits<{
  'update:open': [boolean]
  'tap-section': [{ shelfId: number, side: Side, part: number }]
  save: []
  skip: []
}>()

const title = computed(() => props.previousSectionLabel !== null
  ? `Wo stand ${props.productName} diesmal?`
  : `Wo stand ${props.productName}?`)

const description = computed(() => props.previousSectionLabel !== null ? `Bisher: ${props.previousSectionLabel}` : undefined)

const isCurrentSection = computed(() => props.chosenSectionLabel !== null && props.chosenSectionLabel === props.previousSectionLabel)
const canSave = computed(() => props.chosenSectionLabel !== null && !isCurrentSection.value && !props.saving)
</script>

<template>
  <ResponsiveDialog :open="props.open" :title="title" :description="description" @update:open="emit('update:open', $event)">
    <div class="space-y-3">
      <ZoomablePlan
        :plan="props.plan"
        :pick-section="true"
        :chosen-section="props.chosenSection"
        :store-name="props.plan.name"
        @tap-section="emit('tap-section', $event)"
      />
      <p class="text-small text-muted-foreground">
        Tippe im Plan auf den Abschnitt.
      </p>
      <p class="text-small">
        {{ props.chosenSectionLabel ?? 'Noch nichts gewählt' }}
      </p>
      <p v-if="isCurrentSection" class="text-small text-muted-foreground">
        Das ist der bisherige Abschnitt.
      </p>
    </div>
    <template #footer>
      <Button type="button" class="h-11 flex-1" :disabled="!canSave" @click="emit('save')">
        Speichern
      </Button>
      <Button type="button" variant="outline" class="h-11 flex-1" @click="emit('skip')">
        Überspringen
      </Button>
    </template>
  </ResponsiveDialog>
</template>
