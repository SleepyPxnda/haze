<script setup lang="ts">
import { Button } from '~/components/ui/button'

const props = defineProps<{
  productName: string
  previousSectionLabel: string | null
  chosenSectionLabel: string | null
  saving: boolean
}>()
const emit = defineEmits<{ save: [], skip: [] }>()

const title = computed(() => props.previousSectionLabel !== null
  ? `Wo stand ${props.productName} diesmal?`
  : `Wo stand ${props.productName}?`)

const isCurrentSection = computed(() => props.chosenSectionLabel !== null && props.chosenSectionLabel === props.previousSectionLabel)

const canSave = computed(() => props.chosenSectionLabel !== null && !isCurrentSection.value && !props.saving)
</script>

<template>
  <div class="space-y-3 rounded-md border border-line p-4">
    <div class="space-y-1">
      <h2 class="text-body font-semibold">
        {{ title }}
      </h2>
      <p v-if="previousSectionLabel !== null" class="text-small text-muted-foreground">
        Bisher: {{ previousSectionLabel }}
      </p>
      <p class="text-small text-muted-foreground">
        Tippe im Plan auf den Abschnitt.
      </p>
      <p class="text-small">
        {{ chosenSectionLabel ?? 'Noch nichts gewählt' }}
      </p>
      <p v-if="isCurrentSection" class="text-small text-muted-foreground">
        Das ist der bisherige Abschnitt.
      </p>
    </div>

    <div class="flex items-center gap-2">
      <Button type="button" class="flex-1" :disabled="!canSave" @click="emit('save')">
        Speichern
      </Button>
      <Button type="button" variant="outline" class="flex-1" @click="emit('skip')">
        Überspringen
      </Button>
    </div>
  </div>
</template>
