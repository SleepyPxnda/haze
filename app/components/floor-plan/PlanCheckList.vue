<script setup lang="ts">
import { CircleCheck, CircleX } from '@lucide/vue'
import type { ReachabilityProblem } from '#shared/utils/floorPlan'

const props = defineProps<{ problems: ReachabilityProblem[] }>()

const sideLabels: Record<'top' | 'bottom' | 'left' | 'right', string> = {
  top: 'oben',
  bottom: 'unten',
  left: 'links',
  right: 'rechts',
}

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
    case 'side-unreachable':
      return `„${problem.shelfName}“ · ${sideLabels[problem.side!]} ist vom Eingang aus nicht erreichbar.`
    default:
      return ''
  }
}
</script>

<template>
  <div class="space-y-2">
    <h2 class="text-heading">
      Prüfung
    </h2>
    <div v-if="props.problems.length === 0" role="status" class="flex items-center gap-2 rounded-md border border-success bg-success-subtle px-3 py-2 text-small text-success">
      <CircleCheck class="size-4 shrink-0" />
      Alles erreichbar.
    </div>
    <ul v-else class="space-y-1.5">
      <li
        v-for="(problem, index) in props.problems"
        :key="index"
        role="alert"
        class="flex items-center gap-2 rounded-md border border-danger bg-danger-subtle px-3 py-2 text-small text-danger"
      >
        <CircleX class="size-4 shrink-0" />
        {{ describe(problem) }}
      </li>
    </ul>
  </div>
</template>
