<script setup lang="ts">
import { MapPinOff, Route } from '@lucide/vue'
import { Button } from '~/components/ui/button'
import { Label } from '~/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'

interface StoreOption { id: number, name: string }

const props = defineProps<{ stores: StoreOption[], modelValue: number | null, note?: string | null }>()
const emit = defineEmits<{ 'update:modelValue': [number | null], route: [] }>()

const selectValue = computed<string | undefined>({
  get: () => props.modelValue === null ? undefined : String(props.modelValue),
  set: value => emit('update:modelValue', value === undefined ? null : Number(value)),
})
</script>

<template>
  <div v-if="props.stores.length === 0" class="text-body text-muted-foreground">
    Noch kein Laden – <NuxtLink to="/stores" class="underline">unter Läden anlegen</NuxtLink>.
  </div>
  <div v-else class="space-y-1.5">
    <div class="flex items-center gap-2">
      <Label for="store-select" class="shrink-0 text-body">Einkaufen in:</Label>
      <Select :model-value="selectValue" @update:model-value="selectValue = $event as string">
        <SelectTrigger id="store-select" class="flex-1" aria-label="Laden">
          <SelectValue placeholder="Laden wählen" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem v-for="store in props.stores" :key="store.id" :value="String(store.id)">
            {{ store.name }}
          </SelectItem>
        </SelectContent>
      </Select>
      <Button size="sm" class="h-11" :disabled="props.modelValue === null" @click="emit('route')">
        <Route class="size-4" />
        Route
      </Button>
    </div>
    <p v-if="props.modelValue === null" class="text-small text-muted-foreground">
      Erst Laden wählen
    </p>
    <p
      v-else-if="props.note !== null && props.note !== undefined"
      class="flex items-center gap-1.5 text-small text-warning"
      :class="{ invisible: props.note === '' }"
      :aria-hidden="props.note === '' ? 'true' : undefined"
    >
      <MapPinOff class="size-4 shrink-0" />
      {{ props.note || '\u00A0' }}
    </p>
  </div>
</template>
