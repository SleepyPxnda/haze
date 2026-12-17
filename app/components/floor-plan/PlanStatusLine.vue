<script setup lang="ts">
import { CircleCheck, CircleX } from '@lucide/vue'
import type { ReachabilityProblem } from '#shared/utils/floorPlan'

const props = defineProps<{ problems: ReachabilityProblem[], placedCount: number, totalCount: number, hint: string }>()

function describe(problem: ReachabilityProblem): string {
  switch (problem.type) {
    case 'entrance-missing':
      return 'Eingang fehlt.'
    case 'checkout-missing':
      return 'Kasse fehlt.'
    case 'shelf-without-side':
      return `„${problem.shelfName}“ hat keine Seite zum Gang.`
    case 'checkout-unreachable':
      return 'Die Kasse ist vom Eingang aus nicht erreichbar.'
    case 'shelf-unreachable':
      return `„${problem.shelfName}“ ist vom Eingang aus nicht erreichbar.`
    default:
      return ''
  }
}

const readinessText = computed(() => props.problems.length === 0 ? 'Bereit · Eingang und Kasse erreichbar' : describe(props.problems[0]!))
const progressText = computed(() => `${props.placedCount} von ${props.totalCount} Produkten einsortiert`)
</script>

<template>
  <div class="col-span-2 flex h-[30px] min-w-0 items-center gap-4 overflow-hidden border-t border-line bg-surface-raised px-3 text-small text-muted-foreground">
    <span class="flex shrink-0 items-center gap-1.5" :class="props.problems.length === 0 ? 'text-success' : 'text-danger'">
      <component :is="props.problems.length === 0 ? CircleCheck : CircleX" class="size-4 shrink-0" />
      <span class="truncate">{{ readinessText }}</span>
    </span>
    <span class="shrink-0 tabular-nums">{{ progressText }}</span>
    <span class="min-w-0 flex-1 truncate text-right">{{ props.hint }}</span>
  </div>
</template>
