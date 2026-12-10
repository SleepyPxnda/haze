<script setup lang="ts">
import { Check, Circle } from '@lucide/vue'

interface StoreReadiness { ready: boolean, reason: string | null }
interface StoreRow { id: number, name: string, hasPlan: boolean, readiness: StoreReadiness }
interface Step { label: string, done: boolean, to: string | null }

const props = defineProps<{ stores: StoreRow[] }>()

function hasPlanBasics(store: StoreRow): boolean {
  return store.hasPlan && store.readiness.reason !== 'Eingang fehlt' && store.readiness.reason !== 'Kasse fehlt'
}

const anyReady = computed(() => props.stores.some(store => store.readiness.ready))
const step1Done = computed(() => props.stores.length > 0)
const step2Done = computed(() => props.stores.some(hasPlanBasics))
const step3Done = computed(() => props.stores.some(store => store.readiness.ready))

const planLinkStoreId = computed(() => (props.stores.find(store => !hasPlanBasics(store)) ?? props.stores[0])?.id ?? null)
const firstStoreId = computed(() => props.stores[0]?.id ?? null)

const steps = computed<Step[]>(() => [
  { label: 'Laden anlegen', done: step1Done.value, to: step1Done.value ? null : '/stores' },
  { label: 'Lageplan am Rechner zeichnen (Eingang, Kasse, Regale)', done: step2Done.value, to: step2Done.value ? null : (planLinkStoreId.value !== null ? `/stores/${planLinkStoreId.value}/plan` : '/stores') },
  { label: 'Kategorien im Plan platzieren', done: step3Done.value, to: step3Done.value ? null : (firstStoreId.value !== null ? `/stores/${firstStoreId.value}/plan` : null) },
])
</script>

<template>
  <div v-if="!anyReady" class="space-y-3 rounded-md border border-line bg-surface-raised p-4">
    <p class="text-body font-medium">
      Erst einrichten, dann einkaufen
    </p>
    <ul class="space-y-2">
      <li v-for="step in steps" :key="step.label" class="flex items-start gap-2 text-small">
        <Check v-if="step.done" class="mt-0.5 size-4 shrink-0 text-success" />
        <Circle v-else class="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <span :class="step.done ? 'text-muted-foreground line-through' : ''">
          <span class="sr-only">{{ step.done ? 'Erledigt: ' : 'Offen: ' }}</span>
          {{ step.label }}
          <NuxtLink v-if="step.to" :to="step.to" class="ml-1 underline">
            Los
          </NuxtLink>
        </span>
      </li>
    </ul>
  </div>
</template>
