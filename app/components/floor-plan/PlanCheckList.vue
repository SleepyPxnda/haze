<script setup lang="ts">
import { CircleCheck, CircleX } from '@lucide/vue'
import type { ReachabilityProblem } from '#shared/utils/floorPlan'

interface UnreachableCategoryPlacement { categoryId: number, categoryName: string }

const props = defineProps<{ problems: ReachabilityProblem[], unreachablePlacements: UnreachableCategoryPlacement[] }>()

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
</script>

<template>
  <div class="space-y-2">
    <h2 class="text-heading">
      Prüfung
    </h2>
    <div v-if="props.problems.length === 0 && props.unreachablePlacements.length === 0" role="status" class="flex items-center gap-2 rounded-md border border-success bg-success-subtle px-3 py-2 text-small text-success">
      <CircleCheck class="size-4 shrink-0" />
      Alles erreichbar.
    </div>
    <ul v-else class="space-y-1.5">
      <li
        v-for="(problem, index) in props.problems"
        :key="`problem-${index}`"
        role="alert"
        class="flex items-center gap-2 rounded-md border border-danger bg-danger-subtle px-3 py-2 text-small text-danger"
      >
        <CircleX class="size-4 shrink-0" />
        {{ describe(problem) }}
      </li>
      <li
        v-for="item in props.unreachablePlacements"
        :key="`placement-${item.categoryId}`"
        role="alert"
        class="flex items-center gap-2 rounded-md border border-danger bg-danger-subtle px-3 py-2 text-small text-danger"
      >
        <CircleX class="size-4 shrink-0" />
        „{{ item.categoryName }}“ liegt in einem nicht erreichbaren Abschnitt.
      </li>
    </ul>
  </div>
</template>
