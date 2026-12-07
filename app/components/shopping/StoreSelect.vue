<script setup lang="ts">
import { Route } from '@lucide/vue'
import { Button } from '~/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'

interface StoreOption { id: number, name: string }

const props = defineProps<{ stores: StoreOption[], modelValue: number | null }>()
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
  <div v-else class="flex items-center gap-2">
    <span class="shrink-0 text-body">Einkaufen in:</span>
    <Select :model-value="selectValue" @update:model-value="selectValue = $event as string">
      <SelectTrigger class="h-11 flex-1">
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
</template>
