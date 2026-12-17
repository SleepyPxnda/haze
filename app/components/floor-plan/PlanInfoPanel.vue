<script setup lang="ts">
import { toast } from 'vue-sonner'
import type { ReachabilityProblem } from '#shared/utils/floorPlan'
import PlanCheckList from '~/components/floor-plan/PlanCheckList.vue'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'

interface UnreachableProductPlace { productId: number, productName: string }

const props = defineProps<{ storeName: string, columns: number, rows: number, problems: ReachabilityProblem[], unreachablePlaces: UnreachableProductPlace[] }>()
const emit = defineEmits<{ 'resize-grid': [{ columns: number, rows: number }] }>()

const columnsInput = ref(String(props.columns))
const rowsInput = ref(String(props.rows))

watch(() => props.columns, (value) => { columnsInput.value = String(value) })
watch(() => props.rows, (value) => { rowsInput.value = String(value) })

const gridSizeChanged = computed(() => {
  const columns = Number(columnsInput.value)
  const rows = Number(rowsInput.value)
  return columns !== props.columns || rows !== props.rows
})

const gridSizeValid = computed(() => {
  const columns = Number(columnsInput.value)
  const rows = Number(rowsInput.value)
  return [columns, rows].every(value => Number.isInteger(value) && value >= 5 && value <= 100)
})

const canApplyGridSize = computed(() => gridSizeChanged.value && gridSizeValid.value)

function applyGridSize() {
  if (!gridSizeChanged.value) return
  if (!gridSizeValid.value) {
    toast.error('Spalten und Zeilen müssen zwischen 5 und 100 liegen.')
    return
  }
  emit('resize-grid', { columns: Number(columnsInput.value), rows: Number(rowsInput.value) })
}
</script>

<template>
  <div class="flex h-full flex-col gap-4 overflow-y-auto p-4">
    <h2 class="text-heading">
      {{ props.storeName }}
    </h2>
    <div class="flex items-end gap-2">
      <div class="space-y-1.5">
        <Label for="plan-columns">Spalten</Label>
        <Input id="plan-columns" v-model="columnsInput" type="number" min="5" max="100" class="w-20" @keyup.enter="applyGridSize" />
      </div>
      <div class="space-y-1.5">
        <Label for="plan-rows">Zeilen</Label>
        <Input id="plan-rows" v-model="rowsInput" type="number" min="5" max="100" class="w-20" @keyup.enter="applyGridSize" />
      </div>
      <Button size="sm" variant="outline" :disabled="!canApplyGridSize" @click="applyGridSize">
        Übernehmen
      </Button>
    </div>
    <PlanCheckList :problems="props.problems" :unreachable-places="props.unreachablePlaces" />
  </div>
</template>
